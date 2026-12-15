/**
 * Contract for a table/document store. The only thing a remote provider must implement
 * for CRUD features. Rows use logical camelCase field names.
 */
export class IRemoteTableGateway {
  /**
   * @param {string} table logical table name, e.g. 'questions'
   * @param {{ where?: Object, whereIn?: Object, order?: { column: string, ascending?: boolean }[], limit?: number|null }} [query]
   * @returns {Promise<Object[]>}
   */
  async select(table, query) {
    throw new Error('IRemoteTableGateway.select is not implemented');
  }

  /** @param {{ where?: Object, whereIn?: Object }} [query] @returns {Promise<number>} */
  async count(table, query) {
    throw new Error('IRemoteTableGateway.count is not implemented');
  }

  /** @param {Object[]} rows @returns {Promise<Object[]>} inserted rows */
  async insert(table, rows) {
    throw new Error('IRemoteTableGateway.insert is not implemented');
  }

  /** @param {Object} patch @param {{ where?: Object, whereIn?: Object }} query @returns {Promise<void>} */
  async update(table, patch, query) {
    throw new Error('IRemoteTableGateway.update is not implemented');
  }

  /** @param {{ where?: Object, whereIn?: Object }} query @returns {Promise<void>} */
  async remove(table, query) {
    throw new Error('IRemoteTableGateway.remove is not implemented');
  }
}
