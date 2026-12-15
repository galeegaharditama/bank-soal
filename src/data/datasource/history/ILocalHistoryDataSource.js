export class ILocalHistoryDataSource {
  /** @returns {Object[]} */
  load() {
    throw new Error('ILocalHistoryDataSource.load is not implemented');
  }

  /** @param {Object} entry @returns {void} */
  save(entry) {
    throw new Error('ILocalHistoryDataSource.save is not implemented');
  }
}
