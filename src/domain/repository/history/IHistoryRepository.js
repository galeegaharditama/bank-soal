/** Contract for the last practice sessions on this device. Implementation lives in src/data. */
export class IHistoryRepository {
  /** @returns {Object[]} newest first */
  load() {
    throw new Error('IHistoryRepository.load is not implemented');
  }

  /** @param {Object} entry @returns {void} */
  save(entry) {
    throw new Error('IHistoryRepository.save is not implemented');
  }
}
