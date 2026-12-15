/** Contract for editor authentication at the provider. */
export class IRemoteAuthGateway {
  /** @param {string} email @param {string} password @returns {Promise<void>} */
  async signIn(email, password) {
    throw new Error('IRemoteAuthGateway.signIn is not implemented');
  }

  /** @returns {Promise<void>} */
  async signOut() {
    throw new Error('IRemoteAuthGateway.signOut is not implemented');
  }

  /** @returns {Promise<{ id: string, email: string }|null>} */
  async currentUser() {
    throw new Error('IRemoteAuthGateway.currentUser is not implemented');
  }
}
