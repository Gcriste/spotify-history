/**
 * Postgres helpers for the ingest scripts.
 *
 * These run as plain Node scripts, so they use `pg` directly rather than the
 * `@neondatabase/serverless` driver in src/lib/db.ts -- that one exists for the
 * edge runtime, which does not apply here.
 */

import pg from 'pg'

const { Pool } = pg

/**
 * Postgres caps a statement at 65535 bind parameters. At ~9 columns per row
 * that allows roughly 7000 rows, but smaller batches keep memory flat and make
 * a failure easier to localise.
 */
const BATCH_ROWS = 500

export type Row = Record<string, unknown>

export const createPool = () => {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  return new Pool({ connectionString, max: 4 })
}

/**
 * Multi-row INSERT in chunks. `conflict` is the full conflict clause, e.g.
 * `on conflict (artist_id) do update set name = excluded.name`.
 *
 * Returns the number of rows the server reported as actually written, which
 * for a `do nothing` clause is lower than the number passed in.
 */
export const bulkInsert = async (
  pool: pg.Pool,
  table: string,
  columns: string[],
  rows: Row[],
  conflict: string
): Promise<number> => {
  if (!rows.length) return 0

  let written = 0

  for (let start = 0; start < rows.length; start += BATCH_ROWS) {
    const chunk = rows.slice(start, start + BATCH_ROWS)
    const values: unknown[] = []

    const tuples = chunk.map(row => {
      const placeholders = columns.map(column => {
        values.push(row[column] ?? null)
        return `$${values.length}`
      })
      return `(${placeholders.join(', ')})`
    })

    const result = await pool.query(
      `insert into ${table} (${columns.join(', ')})
       values ${tuples.join(', ')}
       ${conflict}`,
      values
    )

    written += result.rowCount ?? 0
  }

  return written
}

/**
 * Upserts that deliberately `coalesce(excluded.x, table.x)` on the metric and
 * media columns.
 *
 * The same artist arrives from several endpoints with different fidelity -- a
 * geo chart returns a name and nothing else, while the global chart carries
 * listeners and playcount. A naive `set listeners = excluded.listeners` would
 * let the thinner response erase a figure the richer one already stored.
 */
export const upsertArtists = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'artists',
    ['artist_id', 'name', 'mbid', 'url', 'image_url', 'listeners', 'playcount'],
    rows,
    `on conflict (artist_id) do update set
       name      = excluded.name,
       mbid      = coalesce(excluded.mbid, artists.mbid),
       url       = coalesce(excluded.url, artists.url),
       image_url = coalesce(excluded.image_url, artists.image_url),
       listeners = coalesce(excluded.listeners, artists.listeners),
       playcount = coalesce(excluded.playcount, artists.playcount),
       updated_at = now()`
  )

export const upsertAlbums = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'albums',
    ['album_id', 'name', 'artist_id', 'mbid', 'url', 'image_url'],
    rows,
    `on conflict (album_id) do update set
       name      = excluded.name,
       mbid      = coalesce(excluded.mbid, albums.mbid),
       url       = coalesce(excluded.url, albums.url),
       image_url = coalesce(excluded.image_url, albums.image_url),
       updated_at = now()`
  )

export const upsertTracks = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'tracks',
    [
      'track_id',
      'name',
      'artist_id',
      'album_id',
      'mbid',
      'url',
      'duration_ms',
      'listeners',
      'playcount'
    ],
    rows,
    `on conflict (track_id) do update set
       name        = excluded.name,
       album_id    = coalesce(excluded.album_id, tracks.album_id),
       mbid        = coalesce(excluded.mbid, tracks.mbid),
       url         = coalesce(excluded.url, tracks.url),
       duration_ms = coalesce(excluded.duration_ms, tracks.duration_ms),
       listeners   = coalesce(excluded.listeners, tracks.listeners),
       playcount   = coalesce(excluded.playcount, tracks.playcount),
       updated_at  = now()`
  )

/**
 * `rankOffset` is the absolute position of this page's first entry. The API
 * numbers every page from 1, so without it a paged chart's five pages all
 * claim ranks 1..200. Zero for every single-page chart.
 */
export const insertSnapshot = async (
  pool: pg.Pool,
  chartType: string,
  scope: { country?: string; tag?: string; sourceArtistId?: string } = {},
  rankOffset = 0
): Promise<number> => {
  const { rows } = await pool.query<{ id: string }>(
    `insert into chart_snapshots
       (chart_type, country, tag, source_artist_id, rank_offset)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [
      chartType,
      scope.country ?? null,
      scope.tag ?? null,
      scope.sourceArtistId ?? null,
      rankOffset
    ]
  )
  return Number(rows[0].id)
}

/**
 * Must run after every ingest, or the grid serves the previous run's
 * aggregates. CONCURRENTLY needs a view populated at least once, so the
 * blocking form is the fallback.
 */
export const refreshArtistStats = async (pool: pg.Pool) => {
  try {
    await pool.query('refresh materialized view concurrently artist_stats')
  } catch {
    await pool.query('refresh materialized view artist_stats')
  }
}

export const insertChartEntries = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'chart_entries',
    [
      'snapshot_id',
      'rank',
      'artist_id',
      'track_id',
      'album_id',
      'listeners',
      'playcount'
    ],
    rows,
    'on conflict (snapshot_id, rank) do nothing'
  )

export const upsertScrobbleUsers = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'scrobble_users',
    ['username', 'realname', 'country', 'playcount', 'registered_at'],
    rows,
    `on conflict (username) do update set
       realname      = coalesce(excluded.realname, scrobble_users.realname),
       country       = coalesce(excluded.country, scrobble_users.country),
       playcount     = coalesce(excluded.playcount, scrobble_users.playcount),
       registered_at = coalesce(excluded.registered_at, scrobble_users.registered_at),
       fetched_at    = now()`
  )

export const insertPlays = (pool: pg.Pool, rows: Row[]) =>
  bulkInsert(
    pool,
    'plays',
    ['username', 'track_id', 'artist_id', 'album_id', 'played_at', 'source'],
    rows,
    'on conflict (username, track_id, played_at) do nothing'
  )

/** Row counts for every domain table, for the end-of-run report. */
export const tableCounts = async (pool: pg.Pool) => {
  const tables = [
    'artists',
    'albums',
    'tracks',
    'chart_snapshots',
    'chart_entries',
    'scrobble_users',
    'plays'
  ]

  const counts = await Promise.all(
    tables.map(async table => {
      const { rows } = await pool.query<{ count: string }>(
        `select count(*)::text as count from ${table}`
      )
      return [table, Number(rows[0].count)] as const
    })
  )

  return counts
}

export const reportCounts = async (pool: pg.Pool) => {
  const counts = await tableCounts(pool)
  const total = counts.reduce((sum, [, count]) => sum + count, 0)

  console.info('\nRow counts:')
  counts.forEach(([table, count]) => {
    console.info(`  ${table.padEnd(16)} ${count.toLocaleString()}`)
  })
  console.info(`  ${'TOTAL'.padEnd(16)} ${total.toLocaleString()}`)

  return total
}
