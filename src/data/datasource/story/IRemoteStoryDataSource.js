/**
 * Contract for a remote story source. Rows go in, StoryResponse goes out.
 * @typedef {import('../../remote/response/StoryResponse.js').StoryResponse} StoryResponse
 */
export class IRemoteStoryDataSource {
  /** @returns {Promise<StoryResponse[]>} */
  async list() {
    throw new Error('IRemoteStoryDataSource.list is not implemented');
  }

  /** @param {Object} row @returns {Promise<StoryResponse>} */
  async create(row) {
    throw new Error('IRemoteStoryDataSource.create is not implemented');
  }

  /** @param {string} id @param {string} body @returns {Promise<StoryResponse>} */
  async updateBody(id, body) {
    throw new Error('IRemoteStoryDataSource.updateBody is not implemented');
  }

  /** @param {string} id @returns {Promise<void>} */
  async remove(id) {
    throw new Error('IRemoteStoryDataSource.remove is not implemented');
  }
}
