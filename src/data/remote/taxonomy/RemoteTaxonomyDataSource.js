import { IRemoteTaxonomyDataSource } from '../../datasource/taxonomy/IRemoteTaxonomyDataSource.js';
import { toSubjectResponse } from '../response/SubjectResponse.js';
import { toChapterResponse } from '../response/ChapterResponse.js';

const SUBJECTS = 'subjects';
const CHAPTERS = 'chapters';

/** Provider-agnostic: only knows the remote table gateway contract. */
export class RemoteTaxonomyDataSource extends IRemoteTaxonomyDataSource {
  constructor(table) {
    super();
    this.table = table;
  }

  async listSubjects() {
    const rows = await this.table.select(SUBJECTS, { order: [{ column: 'name' }] });
    return rows.map(toSubjectResponse);
  }

  async listChapters({ subjectId, grade } = {}) {
    const where = {};
    if (subjectId) where.subjectId = subjectId;
    if (grade) where.grade = grade;

    const rows = await this.table.select(CHAPTERS, {
      where,
      order: [{ column: 'grade' }, { column: 'name' }],
    });
    return rows.map(toChapterResponse);
  }

  async createSubject(name) {
    const [created] = await this.table.insert(SUBJECTS, [{ name }]);
    if (!created) throw new Error('Mapel gagal disimpan.');
    return toSubjectResponse(created);
  }

  async renameSubject(id, name) {
    await this.table.update(SUBJECTS, { name }, { where: { id } });
    const [updated] = await this.table.select(SUBJECTS, { where: { id } });
    if (!updated) throw new Error('Mapel tidak ditemukan.');
    return toSubjectResponse(updated);
  }

  async removeSubject(id) {
    await this.table.remove(SUBJECTS, { where: { id } });
  }

  async createChapter(chapter) {
    const [created] = await this.table.insert(CHAPTERS, [chapter]);
    if (!created) throw new Error('Bab gagal disimpan.');
    return toChapterResponse(created);
  }

  async renameChapter(id, name) {
    await this.table.update(CHAPTERS, { name }, { where: { id } });
    const [updated] = await this.table.select(CHAPTERS, { where: { id } });
    if (!updated) throw new Error('Bab tidak ditemukan.');
    return toChapterResponse(updated);
  }

  async removeChapter(id) {
    await this.table.remove(CHAPTERS, { where: { id } });
  }
}
