/**
 * Contract for question storage. Implementation lives in src/data/repository.
 * @typedef {import('../model/question/Question.js').Question} Question
 */
export class IQuestionRepository {
  /** @param {{ activeOnly?: boolean }} [filter] @returns {Promise<Question[]>} */
  async list(filter) {
    throw new Error('IQuestionRepository.list is not implemented');
  }

  /** @param {Question} question @returns {Promise<Question>} */
  async create(question) {
    throw new Error('IQuestionRepository.create is not implemented');
  }

  /** @param {string} id @param {Question} question @returns {Promise<Question>} */
  async update(id, question) {
    throw new Error('IQuestionRepository.update is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async remove(id) {
    throw new Error('IQuestionRepository.remove is not implemented');
  }

  /** @param {string[]} ids @returns {Promise<void>} */
  async removeMany(ids) {
    throw new Error('IQuestionRepository.removeMany is not implemented');
  }

  /** @param {string[]} ids @param {boolean} active @returns {Promise<void>} */
  async setActive(ids, active) {
    throw new Error('IQuestionRepository.setActive is not implemented');
  }

  /** @param {{ subjectId?: string, chapterId?: string }} [filter] @returns {Promise<number>} */
  async count(filter) {
    throw new Error('IQuestionRepository.count is not implemented');
  }

  /** @param {Question[]} questions @returns {Promise<number>} */
  async createMany(questions) {
    throw new Error('IQuestionRepository.createMany is not implemented');
  }

  /** @returns {Promise<string|null>} newest updated_at of a published question */
  async latestUpdate() {
    throw new Error('IQuestionRepository.latestUpdate is not implemented');
  }
}
