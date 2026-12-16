import { IRemoteQuestionDataSource } from '../../datasource/question/IRemoteQuestionDataSource.js';
import { toQuestionResponse } from '../response/QuestionResponse.js';

const TABLE = 'questions';

/** Provider-agnostic: only knows the remote table gateway contract. */
export class RemoteQuestionDataSource extends IRemoteQuestionDataSource {
  constructor(table) {
    super();
    this.table = table;
  }

  async list({ activeOnly = false } = {}) {
    const [rows, subjects, chapters, stories] = await Promise.all([
      this.table.select(TABLE, {
        where: activeOnly ? { active: true } : {},
        order: [{ column: 'createdAt', ascending: false }],
      }),
      this.table.select('subjects'),
      this.table.select('chapters'),
      this.table.select('stories'),
    ]);

    const subjectNames = new Map(subjects.map((subject) => [subject.id, subject.name]));
    const chapterNames = new Map(chapters.map((chapter) => [chapter.id, chapter.name]));
    const storyBodies = new Map(stories.map((story) => [story.id, story.body]));
    return rows.map((row) => toQuestionResponse(row, subjectNames, chapterNames, storyBodies));
  }

  async create(row) {
    const [created] = await this.table.insert(TABLE, [row]);
    if (!created) throw new Error('Soal gagal disimpan.');
    return toQuestionResponse(created);
  }

  async update(id, row) {
    await this.table.update(TABLE, row, { where: { id } });
    const [updated] = await this.table.select(TABLE, { where: { id } });
    if (!updated) throw new Error('Soal tidak ditemukan.');
    return toQuestionResponse(updated);
  }

  async remove(id) {
    await this.table.remove(TABLE, { where: { id } });
  }

  async removeMany(ids) {
    if (!ids.length) return;
    await this.table.remove(TABLE, { whereIn: { id: ids } });
  }

  async setActive(ids, active) {
    if (!ids.length) return;
    await this.table.update(TABLE, { active }, { whereIn: { id: ids } });
  }

  async count({ subjectId = null, chapterId = null } = {}) {
    const where = {};
    if (subjectId) where.subjectId = subjectId;
    if (chapterId) where.chapterId = chapterId;
    return this.table.count(TABLE, { where });
  }

  async createMany(rows) {
    if (!rows.length) return 0;
    const inserted = await this.table.insert(TABLE, rows);
    return inserted.length;
  }

  async latestUpdate() {
    const [questionRows, storyRows] = await Promise.all([
      this.table.select(TABLE, {
        where: { active: true },
        order: [{ column: 'updatedAt', ascending: false }],
        limit: 1,
      }),
      this.table.select('stories', {
        order: [{ column: 'updatedAt', ascending: false }],
        limit: 1,
      }),
    ]);

    const dates = [questionRows[0]?.updatedAt, storyRows[0]?.updatedAt].filter(Boolean);
    if (!dates.length) return null;
    return dates.reduce((latest, date) => (Date.parse(date) > Date.parse(latest) ? date : latest));
  }
}
