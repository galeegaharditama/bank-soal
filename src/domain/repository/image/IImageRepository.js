/** Contract for question images (upload + public URL). Implementation lives in src/data/repository. */
export class IImageRepository {
  /** @param {File} file @returns {Promise<string>} storage path */
  async upload(file) {
    throw new Error('IImageRepository.upload is not implemented');
  }

  /** @param {string|null} path @returns {string|null} */
  urlFor(path) {
    throw new Error('IImageRepository.urlFor is not implemented');
  }
}
