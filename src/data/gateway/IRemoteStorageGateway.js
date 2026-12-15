/** Contract for remote file storage (question images). */
export class IRemoteStorageGateway {
  /** @param {string} path @param {File} file @returns {Promise<void>} */
  async upload(path, file) {
    throw new Error('IRemoteStorageGateway.upload is not implemented');
  }

  /** @param {string} path @returns {string} */
  publicUrl(path) {
    throw new Error('IRemoteStorageGateway.publicUrl is not implemented');
  }
}
