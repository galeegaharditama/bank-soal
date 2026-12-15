export class IRemoteImageDataSource {
  /** @param {File} file @returns {Promise<string>} storage path */
  async upload(file) {
    throw new Error('IRemoteImageDataSource.upload is not implemented');
  }

  /** @param {string|null} path @returns {string|null} */
  urlFor(path) {
    throw new Error('IRemoteImageDataSource.urlFor is not implemented');
  }
}
