import 'server-only'
import { getSql } from './db'
import { DEFAULT_DIRECTION, DEFAULT_LIMIT, DEFAULT_SORT } from './artist-query'
import { DIRECTIONS } from './params'
import { SORT_FIELDS } from './artist-columns'
import type { ArtistColumnId, ArtistSortField } from './artist-columns'
import type { ArtistQuery, SortDirection } from './artist-query'

/** The view stores full arrays; slicing here keeps widening out of a migration. */
const GENRE_LIMIT = 3
const COUNTRY_LIMIT = 3

/**
 * Postgres sends `bigint` AND `numeric` as strings. Without converting, a
 * column reaches the client as a string and sorts lexicographically ("9" > "10").
 */
const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const decode = {
  text: (value: unknown): string => (value == null ? '' : String(value)),
  textOrNull: (value: unknown): string | null =>
    value == null ? null : String(value),
  num: (value: unknown): number | null => toNumber(value),
  numOr0: (value: unknown): number => toNumber(value) ?? 0,
  strings: (value: unknown): string[] =>
    Array.isArray(value) ? (value as string[]) : [],
  // Explicit, not `Boolean(value)`: the text protocol renders booleans as
  // 't'/'f', and `Boolean('f')` is true.
  bool: (value: unknown): boolean =>
    value === true || value === 't' || value === 'true'
}

/**
 * The owner bind is pinned at $1 so the per-user expressions below stay
 * literal strings.
 */
const OWNER_PARAM = '$1'

const FAVORITES_JOIN = `left join artist_favorites f
         on f.artist_id = s.artist_id and f.user_id = ${OWNER_PARAM}`

const NOTES_JOIN = `left join artist_notes n
         on n.artist_id = s.artist_id and n.user_id = ${OWNER_PARAM}`

type ColumnSpec = {
  /** Literal SQL, never request-derived. That is the injection guarantee. */
  readonly sql: string
  readonly decode: (value: unknown) => unknown
  /** The join `sql` depends on. Collected and deduplicated into `JOIN_SQL`. */
  readonly join?: string
}

/**
 * `satisfies` rather than an annotation: it checks every catalog column has an
 * expression while preserving the narrow `decode` types `ArtistRow` is built
 * from. `artistId` and `url` are not grid columns -- the row key and the
 * Artist cell's link.
 *
 * Expressions are unqualified against `artist_stats s`. `artist_id` is the
 * exception because the per-user joins also carry it -- any column added to
 * artist_favorites/artist_notes whose name already exists in artist_stats
 * turns an unqualified reference here into a runtime ambiguity error.
 */
const COLUMN_SQL = {
  artistId: { sql: 's.artist_id', decode: decode.text },
  name: { sql: 'name', decode: decode.text },
  url: { sql: 'url', decode: decode.textOrNull },
  mbid: { sql: 'mbid', decode: decode.textOrNull },
  imageUrl: { sql: 'image_url', decode: decode.textOrNull },

  genres: {
    sql: `coalesce(genres[1:${GENRE_LIMIT}], array[]::text[])`,
    decode: decode.strings
  },
  genreCount: { sql: 'genre_count', decode: decode.numOr0 },
  topGenre: { sql: 'top_genre', decode: decode.textOrNull },
  bestGenreRank: { sql: 'best_genre_rank', decode: decode.num },

  listeners: { sql: 'listeners', decode: decode.num },
  playcount: { sql: 'playcount', decode: decode.num },
  playsPerListener: { sql: 'plays_per_listener', decode: decode.num },
  globalRank: { sql: 'global_rank', decode: decode.num },

  countries: { sql: 'countries', decode: decode.numOr0 },
  topCountries: {
    sql: `coalesce(top_countries[1:${COUNTRY_LIMIT}], array[]::text[])`,
    decode: decode.strings
  },
  bestCountry: { sql: 'best_country', decode: decode.textOrNull },
  bestCountryRank: { sql: 'best_country_rank', decode: decode.num },

  trackCount: { sql: 'track_count', decode: decode.numOr0 },
  albumCount: { sql: 'album_count', decode: decode.numOr0 },
  topTrack: { sql: 'top_track', decode: decode.textOrNull },
  topAlbum: { sql: 'top_album', decode: decode.textOrNull },
  trackPlaycount: { sql: 'track_playcount', decode: decode.num },
  avgDurationMs: { sql: 'avg_duration_ms', decode: decode.num },

  chartEntries: { sql: 'chart_entries', decode: decode.numOr0 },
  artistAppearances: { sql: 'artist_appearances', decode: decode.numOr0 },
  trackAppearances: { sql: 'track_appearances', decode: decode.numOr0 },

  favorited: {
    // Row existence IS the favorite, so there is no stored flag to go stale.
    // Never null in either join outcome.
    sql: 'f.artist_id is not null',
    join: FAVORITES_JOIN,
    decode: decode.bool
  },
  notes: {
    // Null means "no note". A blank body is unrepresentable (check
    // constraint), so the client never has to tell "" from "nothing here".
    sql: 'n.body',
    join: NOTES_JOIN,
    decode: decode.textOrNull
  }
} satisfies Record<ArtistColumnId | 'artistId' | 'url', ColumnSpec>

/** Deduplicated by string identity: two columns on one table emit one join. */
const JOIN_SQL = [
  ...new Set(
    Object.values(COLUMN_SQL)
      .map(spec => ('join' in spec ? spec.join : undefined))
      .filter((clause): clause is string => !!clause)
  )
].join('\n       ')

export type ArtistRow = {
  [K in keyof typeof COLUMN_SQL]: ReturnType<(typeof COLUMN_SQL)[K]['decode']>
}

/**
 * What a per-user mutation echoes back: enough to patch the artist wherever it
 * sits in the paged cache. A partial `ArtistRow` so `onMutate` and `onSuccess`
 * share one patch function.
 */
export type ArtistPatch = { artistId: string } & Partial<
  Pick<ArtistRow, 'favorited' | 'notes'>
>

export type ArtistPage = {
  rows: ArtistRow[]
  total: number
  limit: number
  offset: number
  sort: ArtistSortField
  direction: SortDirection
  search: string
}

/** Aliasing to the TypeScript key means the driver returns camelCase directly. */
const SELECT_LIST = Object.entries(COLUMN_SQL)
  .map(([key, spec]) => `${spec.sql} as "${key}"`)
  .join(',\n            ')

const COLUMN_ENTRIES = Object.entries(COLUMN_SQL) as [
  keyof typeof COLUMN_SQL,
  ColumnSpec
][]

const mapRow = (row: Record<string, unknown>): ArtistRow =>
  Object.fromEntries(
    COLUMN_ENTRIES.map(([key, spec]) => [key, spec.decode(row[key])])
  ) as ArtistRow

type SortColumn = {
  readonly expr: string
  /**
   * Nulls last in BOTH directions: 9,012 of 10,012 artists have no global
   * figures, and sorting ascending should start at the smallest real number.
   */
  readonly nullsLast?: boolean
  readonly then?: Partial<Record<SortDirection, readonly string[]>>
}

/**
 * `Record<ArtistSortField, …>` is the drift guard -- a column marked sortable
 * in the catalog with no entry here will not compile.
 */
const SORT_COLUMNS: Record<ArtistSortField, SortColumn> = {
  name: { expr: 'name' },

  topGenre: { expr: 'top_genre', nullsLast: true },
  genreCount: { expr: 'genre_count' },
  bestGenreRank: { expr: 'best_genre_rank', nullsLast: true },

  listeners: { expr: 'listeners', nullsLast: true },
  playcount: {
    expr: 'playcount',
    nullsLast: true,
    then: { desc: ['listeners desc nulls last', 'name asc'] }
  },
  playsPerListener: { expr: 'plays_per_listener', nullsLast: true },
  globalRank: { expr: 'global_rank', nullsLast: true },

  countries: {
    expr: 'countries',
    // 137 artists chart in 30+ countries and would otherwise be alphabetical.
    then: { desc: ['playcount desc nulls last'] }
  },
  bestCountry: { expr: 'best_country', nullsLast: true },
  bestCountryRank: { expr: 'best_country_rank', nullsLast: true },

  trackCount: { expr: 'track_count' },
  albumCount: { expr: 'album_count' },
  topTrack: { expr: 'top_track', nullsLast: true },
  topAlbum: { expr: 'top_album', nullsLast: true },
  trackPlaycount: { expr: 'track_playcount', nullsLast: true },
  avgDurationMs: { expr: 'avg_duration_ms', nullsLast: true },

  chartEntries: { expr: 'chart_entries' },
  artistAppearances: { expr: 'artist_appearances' },
  trackAppearances: { expr: 'track_appearances' },

  favorited: {
    // Postgres orders false < true, so `desc` is "my favorites first" -- the
    // only thing a click on this header can reasonably mean. See
    // `sortDescFirst` in artists-table.tsx.
    expr: 'f.artist_id is not null',
    // Two distinct values across 10,012 rows: without a secondary key the
    // ~10,000 non-favorites fall through to the artist_id tiebreaker and the
    // grid turns alphabetical-by-slug, which reads as the sort being broken.
    then: {
      desc: ['playcount desc nulls last'],
      asc: ['playcount desc nulls last']
    }
  }
}

const directionSql = (direction: SortDirection) =>
  direction === 'desc' ? 'desc' : 'asc'

/**
 * Appends the `artist_id` tiebreaker unconditionally. Without a total order,
 * offset paging shows one artist twice and silently skips another.
 */
const buildOrderBy = (
  field: ArtistSortField,
  direction: SortDirection
): string => {
  const column = SORT_COLUMNS[field]
  const dir = directionSql(direction)
  const head = `${column.expr} ${dir}${column.nullsLast ? ' nulls last' : ''}`

  return [head, ...(column.then?.[direction] ?? []), 's.artist_id asc'].join(
    ', '
  )
}

const ORDER_BY: ReadonlyMap<string, string> = new Map(
  SORT_FIELDS.flatMap(field =>
    DIRECTIONS.map(
      direction =>
        [`${field}:${direction}`, buildOrderBy(field, direction)] as const
    )
  )
)

const orderByFor = (
  sort: ArtistSortField,
  direction: SortDirection
): string => {
  const fragment = ORDER_BY.get(`${sort}:${direction}`)
  if (!fragment) throw new Error(`Unsortable column: ${sort}:${direction}`)
  return fragment
}

/** Unescaped, a search for "50%" matches every name starting "50". */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

const searchWhere = (index: number) => `where s.name ilike $${index}`

/**
 * A page of artists from `artist_stats`, the materialized view built by
 * db/migrations/003-artist-stats.sql. It must be refreshed after an ingest or
 * this serves the previous run's figures -- `npm run db:refresh`.
 *
 * `ownerKey` is a separate argument, never a field on `ArtistQuery`: that type
 * is built entirely from search params, so folding the owner into it would
 * make "whose favorites" a client-controlled value. Signed out binds `''`,
 * which `user_id text not null references "user"` guarantees no row can hold.
 */
export const selectTopArtists = async (
  {
    limit = DEFAULT_LIMIT,
    offset = 0,
    sort = DEFAULT_SORT,
    direction = DEFAULT_DIRECTION,
    search = ''
  }: ArtistQuery,
  ownerKey: string
): Promise<ArtistPage> => {
  const sql = getSql()
  const term = search.trim()
  const filter = term ? `%${escapeLike(term)}%` : null
  const orderBy = orderByFor(sort, direction)

  // `push` returns the new length, which is the 1-based placeholder number.
  const rowParams: unknown[] = [ownerKey]
  const where = filter ? searchWhere(rowParams.push(filter)) : ''
  const limitParam = rowParams.push(limit)
  const offsetParam = rowParams.push(offset)

  // Its own array: the count does not join, so it must not be handed the owner
  // bind -- Postgres rejects a bind carrying more parameters than the
  // statement references.
  const countParams: unknown[] = filter ? [filter] : []
  const countWhere = filter ? searchWhere(1) : ''

  const [rawRows, rawCount] = await Promise.all([
    sql.query(
      `select ${SELECT_LIST}
       from artist_stats s
       ${JOIN_SQL}
       ${where}
       order by ${orderBy}
       limit $${limitParam}
       offset $${offsetParam}`,
      rowParams
    ),
    // The count repeats the filter, or the grid offers 201 pages of 3 results.
    // No joins: both are unique on (user_id, artist_id), so they cannot change
    // the row count.
    sql.query(
      `select count(*)::int as total from artist_stats s ${countWhere}`,
      countParams
    )
  ])

  return {
    rows: (rawRows as Record<string, unknown>[]).map(mapRow),
    total: Number((rawCount as { total: number }[])[0]?.total ?? 0),
    limit,
    offset,
    sort,
    direction,
    search: term
  }
}
