/**
 * @typedef {import('../../remote/response/AuthUserResponse.js').AuthUserResponse} AuthUserResponse
 */
export class IRemoteAuthDataSource {
  /** @param {string} email @param {string} password @returns {Promise<void>} */
  async signIn(email, password) {
    throw new Error('IRemoteAuthDataSource.signIn is not implemented');
  }

  /** @returns {Promise<void>} */
  async signOut() {
    throw new Error('IRemoteAuthDataSource.signOut is not implemented');
  }

  /** @returns {Promise<AuthUserResponse|null>} */
  async currentUser() {
    throw new Error('IRemoteAuthDataSource.currentUser is not implemented');
  }
}
