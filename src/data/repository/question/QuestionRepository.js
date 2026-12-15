import { IQuestionRepository } from '../../../domain/repository/question/IQuestionRepository.js';
import { toEntity, toRow } from '../../mapper/QuestionMapper.js';

/** Implements the domain contract on top of a provider-agnostic question data source. */
export class QuestionRepository extends IQuestionRepository {
  constructor(remote) {
    super();
    this.remote = remote;
  }

  async list(filter) {
    const responses = await this.remote.list(filter);
    return responses.map(toEntity);
  }

  async create(question) {
    return toEntity(await this.remote.create(toRow(question)));
  }

  async update(id, question) {
    return toEntity(await this.remote.update(id, toRow(question)));
  }

  async remove(id) {
    return this.remote.remove(id);
  }

  async removeMany(ids) {
    return this.remote.removeMany(ids);
  }

  async setActive(ids, active) {
    return this.remote.setActive(ids, active);
  }

  async count(filter) {
    return this.remote.count(filter);
  }

  async createMany(questions) {
    return this.remote.createMany(questions.map(toRow));
  }

  async latestUpdate() {
    return this.remote.latestUpdate();
  }
}
