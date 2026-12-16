import assert from 'node:assert/strict';
import { IRemoteTableGateway } from '../gateway/IRemoteTableGateway.js';
import { RemoteQuestionDataSource } from '../remote/question/RemoteQuestionDataSource.js';
import { RemoteStoryDataSource } from '../remote/story/RemoteStoryDataSource.js';
import { RemoteTaxonomyDataSource } from '../remote/taxonomy/RemoteTaxonomyDataSource.js';
import { QuestionRepository } from './question/QuestionRepository.js';
import { StoryRepository } from './story/StoryRepository.js';
import { TaxonomyRepository } from './taxonomy/TaxonomyRepository.js';
import { createQuestion } from '../../domain/model/question/Question.js';
import { createStory } from '../../domain/model/story/Story.js';

const clone = (value) => JSON.parse(JSON.stringify(value));

/** In-memory gateway: lets the whole data path run without a provider. */
class MemoryTable extends IRemoteTableGateway {
  constructor(tables) {
    super();
    this.tables = tables;
    this.sequence = 0;
  }

  rows(table) {
    this.tables[table] ??= [];
    return this.tables[table];
  }

  matches(row, { where = {}, whereIn = {} }) {
    return (
      Object.entries(where).every(([column, value]) => row[column] === value) &&
      Object.entries(whereIn).every(([column, values]) => values.includes(row[column]))
    );
  }

  async select(table, { where, whereIn, order = [], limit = null } = {}) {
    let rows = this.rows(table).filter((row) => this.matches(row, { where, whereIn }));
    if (order.length) {
      rows = [...rows].sort((a, b) => {
        for (const { column, ascending = true } of order) {
          if (a[column] === b[column]) continue;
          return (a[column] < b[column] ? -1 : 1) * (ascending ? 1 : -1);
        }
        return 0;
      });
    }
    if (limit) rows = rows.slice(0, limit);
    return clone(rows);
  }

  async count(table, { where, whereIn } = {}) {
    return this.rows(table).filter((row) => this.matches(row, { where, whereIn })).length;
  }

  async insert(table, rows) {
    const created = rows.map((row) => {
      const stored = {
        ...row,
        id: row.id ?? `id-${++this.sequence}`,
        createdAt: row.createdAt ?? `2026-01-01T00:00:${String(this.sequence).padStart(2, '0')}Z`,
        updatedAt: `2026-01-01T00:00:${String(this.sequence).padStart(2, '0')}Z`,
      };
      this.rows(table).push(stored);
      return stored;
    });
    return clone(created);
  }

  async update(table, patch, query) {
    for (const row of this.rows(table)) {
      if (this.matches(row, query)) Object.assign(row, patch, { updatedAt: '2026-01-02T00:00:00Z' });
    }
  }

  async remove(table, query) {
    this.tables[table] = this.rows(table).filter((row) => !this.matches(row, query));
  }
}

const table = new MemoryTable({ questions: [], subjects: [], chapters: [], stories: [] });
const taxonomy = new TaxonomyRepository(new RemoteTaxonomyDataSource(table));
const repository = new QuestionRepository(new RemoteQuestionDataSource(table));
const storyRepository = new StoryRepository(new RemoteStoryDataSource(table));

// Mapel + bab are normalised and reused.
const subject = await taxonomy.createSubject('  Matematika   Dasar ');
assert.equal(subject.name, 'Matematika Dasar', 'create trims and collapses spaces');

const chapter = await taxonomy.createChapter({ subjectId: subject.id, grade: 3, name: 'Pecahan' });
assert.equal(chapter.subjectId, subject.id);

const draft = createQuestion({
  subjectId: subject.id,
  chapterId: chapter.id,
  grade: 3,
  type: 'pg',
  prompt: '1/2 + 1/2 = ?',
  optionA: '1',
  optionB: '2',
  answer: 'A',
  explanation: 'Setengah ditambah setengah.',
  active: true,
});

const created = await repository.create(draft);
assert.ok(created.id, 'insert returns the stored id');
assert.equal(created.grade, 3);

const listed = await repository.list();
assert.equal(listed[0].subject, 'Matematika Dasar', 'list joins the mapel name');
assert.equal(listed[0].chapter, 'Pecahan', 'list joins the bab name');
assert.equal((await repository.count({ subjectId: subject.id })), 1);
assert.equal((await repository.count({ chapterId: chapter.id })), 1);

const updated = await repository.update(created.id, createQuestion({ ...created, prompt: 'Soal baru' }));
assert.equal(updated.prompt, 'Soal baru');
assert.equal((await repository.list())[0].prompt, 'Soal baru');

await repository.setActive([created.id], false);
assert.equal((await repository.list())[0].active, false, 'draft flag is stored');
assert.equal((await repository.list({ activeOnly: true })).length, 0, 'activeOnly filters drafts out');

const many = [
  createQuestion({ ...draft, prompt: 'Soal A', active: false }),
  createQuestion({ ...draft, prompt: 'Soal B', active: false }),
];
assert.equal(await repository.createMany(many), 2);
assert.equal((await repository.list()).length, 3);

await repository.removeMany([created.id]);
assert.equal((await repository.list()).length, 2);
await repository.remove(created.id);
assert.equal((await repository.list()).length, 2, 'deleting a missing id is harmless');

// Import planning and ensure share one planner.
const imported = [
  createQuestion({ subject: 'IPA', grade: 3, chapter: 'Wujud Benda', type: 'isian', prompt: 'Es ...', answer: 'mencair', explanation: 'Padat ke cair.', active: true }),
  createQuestion({ subject: 'ipa', grade: 3, chapter: 'wujud benda', type: 'isian', prompt: 'Air ...', answer: 'membeku', explanation: 'Cair ke padat.', active: true }),
];

const plan = await taxonomy.plan(imported);
assert.deepEqual(plan.missingSubjects, ['IPA']);
assert.equal(plan.missingChapters.length, 1, 'case and spacing do not create a second bab');

const lookups = await taxonomy.ensure(imported);
for (const question of imported) {
  question.subjectId = lookups.subjectIdFor(question.subject);
  question.chapterId = lookups.chapterIdFor(question);
  assert.ok(question.subjectId, 'existing or created mapel gets an id');
  assert.ok(question.chapterId, 'existing or created bab gets an id');
}
assert.equal((await taxonomy.listSubjects()).filter((item) => item.name.toLowerCase() === 'ipa').length, 1);

const again = await taxonomy.ensure(imported);
assert.equal(again.subjectIdFor('IPA'), imported[0].subjectId, 'ensure is idempotent');

// A story is stored once; members read its body and keep their numbered order.
const story = await storyRepository.create(
  createStory({ subjectId: subject.id, chapterId: chapter.id, grade: 3, body: 'Kisah kancil.' })
);
assert.ok(story.id, 'story insert returns the stored id');
const member = await repository.create(
  createQuestion({ ...draft, prompt: 'Siapa tokohnya?', storyId: story.id, storyPosition: 1, active: true })
);
const listedStory = await repository.list();
const memberEntity = listedStory.find((question) => question.id === member.id);
assert.equal(memberEntity.storyId, story.id);
assert.equal(memberEntity.storyPosition, 1, 'story position survives the write');
assert.equal(memberEntity.storyBody, 'Kisah kancil.', 'list joins the story body');

// Undo delete: createMany puts members back with the same story and position.
const removedMember = listedStory.filter((question) => question.id === member.id);
await repository.removeMany(removedMember.map((question) => question.id));
assert.equal((await repository.list()).some((question) => question.id === member.id), false);
await repository.createMany(removedMember);
const restored = (await repository.list()).find((question) => question.id === member.id);
assert.equal(restored.storyId, story.id, 'restored question keeps its story');
assert.equal(restored.storyPosition, 1, 'restored question keeps its position');

// latestUpdate reads the newest active question before any story edit happens.
const newest = await repository.create(imported[1]);
assert.equal(
  await repository.latestUpdate(),
  table.rows('questions').find((row) => row.id === newest.id).updatedAt
);

// Editing the story text changes the body seen by its members.
const updatedStory = await storyRepository.updateBody(story.id, 'Kisah kancil yang baru.');
assert.equal(updatedStory.body, 'Kisah kancil yang baru.');
const bodyAfterEdit = (await repository.list()).find((question) => question.id === member.id);
assert.equal(bodyAfterEdit.storyBody, 'Kisah kancil yang baru.');
assert.equal(
  await repository.latestUpdate(),
  table.rows('stories').find((row) => row.id === story.id).updatedAt,
  'a story edit moves latestUpdate forward'
);

// Story delete removes the row; undo can restore it with the same id.
const removable = await storyRepository.create(
  createStory({ subjectId: subject.id, grade: 3, body: 'Cerita sementara.' })
);
await storyRepository.remove(removable.id);
assert.equal(
  table.rows('stories').some((row) => row.id === removable.id),
  false,
  'remove deletes the story row'
);
const restoredStory = await storyRepository.create(removable);
assert.equal(restoredStory.id, removable.id, 'undo restores the story with its id');

console.log('Repository integration checks passed.');
