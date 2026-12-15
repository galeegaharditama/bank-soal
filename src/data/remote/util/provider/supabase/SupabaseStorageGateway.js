import { IRemoteStorageGateway } from '../../../../gateway/IRemoteStorageGateway.js';
import { supabase } from './supabaseClient.js';
import { IMAGE_BUCKET } from './config.js';

export class SupabaseStorageGateway extends IRemoteStorageGateway {
  async upload(path, file) {
    const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { upsert: false });
    if (error) throw error;
  }

  publicUrl(path) {
    return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  }
}
