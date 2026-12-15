/**
 * Contract for mapel/bab storage. Implementation lives in src/data/repository.
 * @typedef {import('../model/taxonomy/Taxonomy.js').Subject} Subject
 * @typedef {import('../model/taxonomy/Taxonomy.js').Chapter} Chapter
 * @typedef {import('../model/question/Question.js').Question} Question
 */
export class ITaxonomyRepository {
  /** @returns {Promise<Subject[]>} */
  async listSubjects() {
    throw new Error('ITaxonomyRepository.listSubjects is not implemented');
  }

  /** @param {{ subjectId?: string, grade?: number }} [filter] @returns {Promise<Chapter[]>} */
  async listChapters(filter) {
    throw new Error('ITaxonomyRepository.listChapters is not implemented');
  }

  /** @param {string} name @returns {Promise<Subject>} */
  async createSubject(name) {
    throw new Error('ITaxonomyRepository.createSubject is not implemented');
  }

  /** @param {string} id @param {string} name @returns {Promise<Subject>} */
  async renameSubject(id, name) {
    throw new Error('ITaxonomyRepository.renameSubject is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async removeSubject(id) {
    throw new Error('ITaxonomyRepository.removeSubject is not implemented');
  }

  /** @param {{ subjectId: string, grade: number, name: string }} chapter @returns {Promise<Chapter>} */
  async createChapter(chapter) {
    throw new Error('ITaxonomyRepository.createChapter is not implemented');
  }

  /** @param {string} id @param {string} name @returns {Promise<Chapter>} */
  async renameChapter(id, name) {
    throw new Error('ITaxonomyRepository.renameChapter is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async removeChapter(id) {
    throw new Error('ITaxonomyRepository.removeChapter is not implemented');
  }

  /** @param {Question[]} questions @returns {Promise<{ missingSubjects: string[], missingChapters: Object[] }>} */
  async plan(questions) {
    throw new Error('ITaxonomyRepository.plan is not implemented');
  }

  /** @param {Question[]} questions @returns {Promise<Object>} id lookups by name */
  async ensure(questions) {
    throw new Error('ITaxonomyRepository.ensure is not implemented');
  }
}
