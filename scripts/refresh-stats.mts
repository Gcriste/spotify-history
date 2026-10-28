/**
 * Rebuilds `artist_stats` on its own. `ingest:charts` refreshes at the end of
 * its run, but that run is 900 API requests -- the view definition changes far
 * more often than the data does.
 *
 * Usage: npm run db:refresh
 */

import { createPool, refreshArtistStats, tableCounts } from './db.mts'

const main = async () => {
  const pool = createPool()

  const started = Date.now()
  await refreshArtistStats(pool)
  console.info(`Refreshed artist_stats in ${Date.now() - started}ms`)

  const { rows } = await pool.query<{ count: string }>(
    'select count(*)::text as count from artist_stats'
  )
  console.info(`  rows: ${Number(rows[0].count).toLocaleString()}`)

  // A different row count than `artists` means a join dropped someone.
  const counts = await tableCounts(pool)
  const artists = counts.find(([table]) => table === 'artists')?.[1] ?? 0
  if (artists !== Number(rows[0].count)) {
    console.error(
      `  WARNING: artists has ${artists.toLocaleString()} rows but artist_stats has ${Number(
        rows[0].count
      ).toLocaleString()}`
    )
  }

  await pool.end()
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
