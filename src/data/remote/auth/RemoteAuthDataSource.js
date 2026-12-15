import { IRemoteAuthDataSource } from '../../datasource/auth/IRemoteAuthDataSource.js';
import { toAuthUserResponse } from '../response/AuthUserResponse.js';

export class RemoteAuthDataSource extends IRemoteAuthDataSource {
  constructor(auth) {
    super();
    this.auth = auth;
  }

  signIn(email, password) {
    return this.auth.signIn(email, password);
  }

  signOut() {
    return this.auth.signOut();
  }

  async currentUser() {
    return toAuthUserResponse(await this.auth.currentUser());
  }
}
