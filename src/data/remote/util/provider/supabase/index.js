import { SupabaseTableGateway } from './SupabaseTableGateway.js';
import { SupabaseAuthGateway } from './SupabaseAuthGateway.js';
import { SupabaseStorageGateway } from './SupabaseStorageGateway.js';
import { SUPABASE_URL } from './config.js';

/** Wire one provider. Swapping provider means another folder like this and one import in container.js. */
export function createRemoteGateways() {
  return {
    table: new SupabaseTableGateway(),
    auth: new SupabaseAuthGateway(),
    storage: new SupabaseStorageGateway(),
    isConfigured: !SUPABASE_URL.includes('YOUR-PROJECT'),
  };
}
