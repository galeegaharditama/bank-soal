/** Contract for editor authentication. Implementation lives in src/data/repository. */
export class IAuthRepository {
  /** @param {string} email @param {string} password @returns {Promise<void>} */
  async signIn(email, password) {
    throw new Error('IAuthRepository.signIn is not implemented');
  }

  /** @returns {Promise<void>} */
  async signOut() {
    throw new Error('IAuthRepository.signOut is not implemented');
  }

  /** @returns {Promise<{ id: string, email: string }|null>} */
  async currentUser() {
    throw new Error('IAuthRepository.currentUser is not implemented');
  }
}
