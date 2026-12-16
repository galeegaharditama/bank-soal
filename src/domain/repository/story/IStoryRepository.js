/**
 * Contract for story storage. Implementation lives in src/data/repository.
 * @typedef {import('../../model/story/Story.js').Story} Story
 */
export class IStoryRepository {
  /** @returns {Promise<Story[]>} */
  async list() {
    throw new Error('IStoryRepository.list is not implemented');
  }

  /** @param {Story} story @returns {Promise<Story>} */
  async create(story) {
    throw new Error('IStoryRepository.create is not implemented');
  }

  /** @param {string} id @param {string} body @returns {Promise<Story>} */
  async updateBody(id, body) {
    throw new Error('IStoryRepository.updateBody is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async remove(id) {
    throw new Error('IStoryRepository.remove is not implemented');
  }
}
