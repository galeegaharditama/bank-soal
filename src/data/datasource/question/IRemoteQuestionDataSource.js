/**
 * Contract for a remote question source. Rows go in, QuestionResponse goes out,
 * so a new provider only replaces the implementation, never the caller.
 * @typedef {import('../../remote/response/QuestionResponse.js').QuestionResponse} QuestionResponse
 */
export class IRemoteQuestionDataSource {
  /** @param {{ activeOnly?: boolean }} [filter] @returns {Promise<QuestionResponse[]>} */
  async list(filter) {
    throw new Error('IRemoteQuestionDataSource.list is not implemented');
  }

  /** @param {Object} row @returns {Promise<QuestionResponse>} */
  async create(row) {
    throw new Error('IRemoteQuestionDataSource.create is not implemented');
  }

  /** @param {string} id @param {Object} row @returns {Promise<QuestionResponse>} */
  async update(id, row) {
    throw new Error('IRemoteQuestionDataSource.update is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async remove(id) {
    throw new Error('IRemoteQuestionDataSource.remove is not implemented');
  }

  /** @param {string[]} ids @returns {Promise<void>} */
  async removeMany(ids) {
    throw new Error('IRemoteQuestionDataSource.removeMany is not implemented');
  }

  /** @param {string[]} ids @param {boolean} active @returns {Promise<void>} */
  async setActive(ids, active) {
    throw new Error('IRemoteQuestionDataSource.setActive is not implemented');
  }

  /** @param {{ subjectId?: string, chapterId?: string }} [filter] @returns {Promise<number>} */
  async count(filter) {
    throw new Error('IRemoteQuestionDataSource.count is not implemented');
  }

  /** @param {Object[]} rows @returns {Promise<number>} */
  async createMany(rows) {
    throw new Error('IRemoteQuestionDataSource.createMany is not implemented');
  }

  /** @returns {Promise<string|null>} */
  async latestUpdate() {
    throw new Error('IRemoteQuestionDataSource.latestUpdate is not implemented');
  }
}
