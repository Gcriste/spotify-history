import 'server-only'
import { getSql } from './db'

export type ArtistRow = {
  artistId: string
  name: string
  listeners: number | null
  playcount: number | null
  url: string | null
  imageUrl: string | null
}

export type ArtistPage = {
  rows: ArtistRow[]
  total: number
  limit: number
  offset: number
}

/** Keeps a stray `?limit=99999` from trying to serialise the whole table. */
export const MAX_LIMIT = 200
export const DEFAULT_LIMIT = 50

type DbRow = {
  artist_id: string
  name: string
  listeners: string | number | null
  playcount: string | number | null
  url: string | null
  image_url: string | null
}

/**
 * Postgres `bigint` arrives as a string, because a bigint can exceed
 * `Number.MAX_SAFE_INTEGER` and the driver will not silently lose precision.
 * Playcounts here top out in the billions, well inside a JS number's safe
 * range, so converting is safe -- but it has to be explicit, or the column
 * reaches the client as a string and sorts lexicographically in a grid
 * ("9" > "10").
 */
const toNumber = (value: string | number | null): number | null => {
  if (value === null) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * A page of artists, most-played first.
 *
 * `nulls last` matters: only around 1,000 of the 10,012 artists carry metrics.
 * Those came from the global charts, while the rest were discovered through
 * country and genre charts, which report figures scoped to that country or tag
 * rather than global ones -- so they are deliberately left null instead of
 * being filled with a number that means something different.
 */
export const selectTopArtists = async ({
  limit = DEFAULT_LIMIT,
  offset = 0
}: {
  limit?: number
  offset?: number
} = {}): Promise<ArtistPage> => {
  const sql = getSql()

  // Cast after awaiting, not before: the driver's own promise type is not
  // structurally comparable to Promise<DbRow[]>, so asserting on the pending
  // query is rejected while asserting on the resolved rows is fine.
  const [rawRows, rawCount] = await Promise.all([
    sql`
      select artist_id, name, listeners, playcount, url, image_url
      from artists
      order by playcount desc nulls last, listeners desc nulls last, name asc
      limit ${limit}
      offset ${offset}
    `,
    sql`select count(*)::text as total from artists`
  ])

  const rows = rawRows as DbRow[]
  const counted = rawCount as { total: string }[]

  return {
    rows: rows.map(row => ({
      artistId: row.artist_id,
      name: row.name,
      listeners: toNumber(row.listeners),
      playcount: toNumber(row.playcount),
      url: row.url,
      imageUrl: row.image_url
    })),
    total: Number(counted[0]?.total ?? 0),
    limit,
    offset
  }
}
