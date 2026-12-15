import { IRemoteTableGateway } from '../../../../gateway/IRemoteTableGateway.js';
import { translateError } from '../../../errors.js';
import { supabase } from './supabaseClient.js';

const CHUNK = 100;

const toCamelKey = (key) => key.replace(/_([a-z0-9])/g, (_, char) => char.toUpperCase());
const toSnakeKey = (key) => key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`);
const toCamelRow = (row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [toCamelKey(key), value]));
const toSnakeRow = (row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [toSnakeKey(key), value]));

const run = (result) => {
  if (result.error) throw translateError(result.error);
  return result;
};

const applyFilters = (query, { where = {}, whereIn = {} } = {}) => {
  let filtered = query;
  for (const [column, value] of Object.entries(where)) filtered = filtered.eq(toSnakeKey(column), value);
  for (const [column, values] of Object.entries(whereIn)) filtered = filtered.in(toSnakeKey(column), values);
  return filtered;
};

export class SupabaseTableGateway extends IRemoteTableGateway {
  async select(table, { where = {}, whereIn = {}, order = [], limit = null } = {}) {
    let query = applyFilters(supabase.from(table).select('*'), { where, whereIn });
    for (const { column, ascending = true } of order) query = query.order(toSnakeKey(column), { ascending });
    if (limit) query = query.limit(limit);

    const { data } = run(await query);
    return data.map(toCamelRow);
  }

  async count(table, { where = {}, whereIn = {} } = {}) {
    const query = applyFilters(supabase.from(table).select('id', { count: 'exact', head: true }), { where, whereIn });
    const { count } = run(await query);
    return count ?? 0;
  }

  async insert(table, rows) {
    if (!rows.length) return [];

    const inserted = [];
    for (let index = 0; index < rows.length; index += CHUNK) {
      const chunk = rows.slice(index, index + CHUNK).map(toSnakeRow);
      const { data } = run(await supabase.from(table).insert(chunk).select('*'));
      inserted.push(...data.map(toCamelRow));
    }
    return inserted;
  }

  async update(table, patch, { where = {}, whereIn = {} } = {}) {
    const query = applyFilters(supabase.from(table).update(toSnakeRow(patch)), { where, whereIn });
    run(await query);
  }

  async remove(table, { where = {}, whereIn = {} } = {}) {
    const query = applyFilters(supabase.from(table).delete(), { where, whereIn });
    run(await query);
  }
}
