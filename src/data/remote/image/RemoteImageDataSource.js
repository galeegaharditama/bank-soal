import { IRemoteImageDataSource } from '../../datasource/image/IRemoteImageDataSource.js';

export class RemoteImageDataSource extends IRemoteImageDataSource {
  constructor(storage) {
    super();
    this.storage = storage;
  }

  async upload(file) {
    const extension = file.name.split('.').pop() || 'png';
    const path = `${crypto.randomUUID()}.${extension}`;
    await this.storage.upload(path, file);
    return path;
  }

  urlFor(path) {
    if (!path) return null;
    // Imported rows may already hold a full URL (e.g. a sheet column with image links).
    if (/^https?:\/\//i.test(path)) return path;
    return this.storage.publicUrl(path);
  }
}
