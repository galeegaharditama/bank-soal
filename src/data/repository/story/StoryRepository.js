import { IStoryRepository } from '../../../domain/repository/story/IStoryRepository.js';
import { toEntity, toRow } from '../../mapper/StoryMapper.js';

/** Implements the domain contract on top of a provider-agnostic story data source. */
export class StoryRepository extends IStoryRepository {
  constructor(remote) {
    super();
    this.remote = remote;
  }

  async list() {
    const responses = await this.remote.list();
    return responses.map(toEntity);
  }

  async create(story) {
    return toEntity(await this.remote.create(toRow(story)));
  }

  async updateBody(id, body) {
    return toEntity(await this.remote.updateBody(id, body));
  }

  async remove(id) {
    return this.remote.remove(id);
  }
}
