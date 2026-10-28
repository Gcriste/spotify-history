import 'server-only'
import { getSql } from './db'
import { CONFIG_VERSION, parseColumnPrefs } from './table-preferences-query'
import type { ColumnPref, TableKey } from './table-preferences-query'

type DbRow = { config: unknown }

/**
 * Re-validated on the way out: a hand-edited row should degrade to "no saved
 * layout" rather than crash a public page.
 */
export const selectColumnConfig = async (
  userId: string,
  tableKey: TableKey
): Promise<ColumnPref[] | null> => {
  const sql = getSql()

  const rows = (await sql.query(
    'select config from table_preferences where user_id = $1 and table_key = $2',
    [userId, tableKey]
  )) as DbRow[]

  const config = rows[0]?.config
  if (typeof config !== 'object' || config === null) return null

  return parseColumnPrefs((config as { columns?: unknown }).columns)
}

export const upsertColumnConfig = async (
  userId: string,
  tableKey: TableKey,
  columns: ColumnPref[]
): Promise<void> => {
  const sql = getSql()

  // Stringify + explicit `::jsonb`: the driver serialises a bare JS array as a
  // Postgres array literal, which is not valid jsonb.
  await sql.query(
    `insert into table_preferences (user_id, table_key, config, updated_at)
     values ($1, $2, $3::jsonb, now())
     on conflict (user_id, table_key)
     do update set config = excluded.config, updated_at = now()`,
    [userId, tableKey, JSON.stringify({ version: CONFIG_VERSION, columns })]
  )
}
