import { IRemoteStoryDataSource } from '../../datasource/story/IRemoteStoryDataSource.js';
import { toStoryResponse } from '../response/StoryResponse.js';

const TABLE = 'stories';

/** Provider-agnostic: only knows the remote table gateway contract. */
export class RemoteStoryDataSource extends IRemoteStoryDataSource {
  constructor(table) {
    super();
    this.table = table;
  }

  async list() {
    const rows = await this.table.select(TABLE, {
      order: [{ column: 'createdAt', ascending: false }],
    });
    return rows.map(toStoryResponse);
  }

  async create(row) {
    const [created] = await this.table.insert(TABLE, [row]);
    if (!created) throw new Error('Cerita gagal disimpan.');
    return toStoryResponse(created);
  }

  async updateBody(id, body) {
    await this.table.update(TABLE, { body }, { where: { id } });
    const [updated] = await this.table.select(TABLE, { where: { id } });
    if (!updated) throw new Error('Cerita tidak ditemukan.');
    return toStoryResponse(updated);
  }

  async remove(id) {
    await this.table.remove(TABLE, { where: { id } });
  }
}
