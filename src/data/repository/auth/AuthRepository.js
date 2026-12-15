import { IAuthRepository } from '../../../domain/repository/auth/IAuthRepository.js';

export class AuthRepository extends IAuthRepository {
  constructor(remote) {
    super();
    this.remote = remote;
  }

  signIn(email, password) {
    return this.remote.signIn(email, password);
  }

  signOut() {
    return this.remote.signOut();
  }

  currentUser() {
    return this.remote.currentUser();
  }
}
