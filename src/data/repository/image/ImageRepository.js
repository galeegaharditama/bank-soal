import { IImageRepository } from '../../../domain/repository/image/IImageRepository.js';

export class ImageRepository extends IImageRepository {
  constructor(remote) {
    super();
    this.remote = remote;
  }

  upload(file) {
    return this.remote.upload(file);
  }

  urlFor(path) {
    return this.remote.urlFor(path);
  }
}
