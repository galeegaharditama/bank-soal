import assert from 'node:assert/strict';
import { IRemoteTableGateway } from '../gateway/IRemoteTableGateway.js';
import { RemoteQuestionDataSource } from '../remote/question/RemoteQuestionDataSource.js';
import { RemoteTaxonomyDataSource } from '../remote/taxonomy/RemoteTaxonomyDataSource.js';
import { QuestionRepository } from './question/QuestionRepository.js';
import { TaxonomyRepository } from './taxonomy/TaxonomyRepository.js';
import { createQuestion } from '../../domain/model/question/Question.js';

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
        createdAt: row.createdAt ?? `2026-01-01T00:00:0${this.sequence}Z`,
        updatedAt: `2026-01-01T00:00:0${this.sequence}Z`,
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

const table = new MemoryTable({ questions: [], subjects: [], chapters: [] });
const taxonomy = new TaxonomyRepository(new RemoteTaxonomyDataSource(table));
const repository = new QuestionRepository(new RemoteQuestionDataSource(table));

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

// latestUpdate reads the newest active row.
assert.equal(await repository.latestUpdate(), null, 'no active question yet');
const newest = await repository.create(imported[1]);
assert.equal(
  await repository.latestUpdate(),
  table.rows('questions').find((row) => row.id === newest.id).updatedAt
);

console.log('Repository integration checks passed.');
