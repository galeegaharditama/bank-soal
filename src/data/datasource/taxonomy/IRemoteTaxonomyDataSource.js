/**
 * @typedef {import('../../remote/response/SubjectResponse.js').SubjectResponse} SubjectResponse
 * @typedef {import('../../remote/response/ChapterResponse.js').ChapterResponse} ChapterResponse
 */
export class IRemoteTaxonomyDataSource {
  /** @returns {Promise<SubjectResponse[]>} */
  async listSubjects() {
    throw new Error('IRemoteTaxonomyDataSource.listSubjects is not implemented');
  }

  /** @param {{ subjectId?: string, grade?: number }} [filter] @returns {Promise<ChapterResponse[]>} */
  async listChapters(filter) {
    throw new Error('IRemoteTaxonomyDataSource.listChapters is not implemented');
  }

  /** @param {string} name @returns {Promise<SubjectResponse>} */
  async createSubject(name) {
    throw new Error('IRemoteTaxonomyDataSource.createSubject is not implemented');
  }

  /** @param {string} id @param {string} name @returns {Promise<SubjectResponse>} */
  async renameSubject(id, name) {
    throw new Error('IRemoteTaxonomyDataSource.renameSubject is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async removeSubject(id) {
    throw new Error('IRemoteTaxonomyDataSource.removeSubject is not implemented');
  }

  /** @param {{ subjectId: string, grade: number, name: string }} chapter @returns {Promise<ChapterResponse>} */
  async createChapter(chapter) {
    throw new Error('IRemoteTaxonomyDataSource.createChapter is not implemented');
  }

  /** @param {string} id @param {string} name @returns {Promise<ChapterResponse>} */
  async renameChapter(id, name) {
    throw new Error('IRemoteTaxonomyDataSource.renameChapter is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async removeChapter(id) {
    throw new Error('IRemoteTaxonomyDataSource.removeChapter is not implemented');
  }
}
