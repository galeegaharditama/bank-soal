import { IHistoryRepository } from '../../../domain/repository/history/IHistoryRepository.js';

export class HistoryRepository extends IHistoryRepository {
  constructor(local) {
    super();
    this.local = local;
  }

  load() {
    return this.local.load();
  }

  save(entry) {
    return this.local.save(entry);
  }
}
