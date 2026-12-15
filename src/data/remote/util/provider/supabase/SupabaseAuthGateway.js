import { IRemoteAuthGateway } from '../../../../gateway/IRemoteAuthGateway.js';
import { supabase } from './supabaseClient.js';

// Users are created in the Supabase dashboard (Authentication -> Add user), so there is no sign-up screen.
export class SupabaseAuthGateway extends IRemoteAuthGateway {
  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) return;
    const wrongCredentials =
      error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message ?? '');
    throw new Error(wrongCredentials ? 'Email atau kata sandi salah.' : error.message);
  }

  async signOut() {
    await supabase.auth.signOut();
  }

  async currentUser() {
    const { data, error } = await supabase.auth.getUser();
    if (error) return null;
    if (!data.user) return null;
    return { id: data.user.id, email: data.user.email ?? '' };
  }
}
