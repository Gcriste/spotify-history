/**
 * The artists grid's column catalog. Drives the grid's column defs, the sort
 * whitelist, the right-alignment set and the configure-columns modal, so a
 * column is declared once here plus one SQL expression in `./artists`.
 */

import type { ColumnCatalogEntry, ColumnPref } from './table-preferences-query'

export const COLUMN_GROUPS = [
  'Yours',
  'Identity',
  'Genres',
  'Popularity',
  'Reach',
  'Catalog',
  'Chart activity'
] as const

type ColumnGroup = (typeof COLUMN_GROUPS)[number]

/**
 * Catalog order is the default column order. `defaultVisible` is the five
 * columns the grid shipped with -- most of the rest are sparse (percentages
 * noted below), so they start hidden and wait in the modal.
 *
 * `sortable` is stated on every entry, including false ones: it derives
 * `ArtistSortField`, so an omission would silently drop a column from the sort
 * whitelist rather than fail to compile.
 */
export const ARTIST_COLUMN_CATALOG = [
  {
    id: 'name',
    label: 'Artist',
    group: 'Identity',
    defaultVisible: true,
    sortable: true,
    locked: true
  },
  // Both immediately after `name`: it is locked and sticky, so anything placed
  // before it would pin the wrong column.
  {
    id: 'favorited',
    label: 'Favorite',
    group: 'Yours',
    defaultVisible: true,
    sortable: true,
    signedInOnly: true
  },
  {
    id: 'notes',
    label: 'Notes',
    group: 'Yours',
    defaultVisible: true,
    // Ordering by note prose is nonsense; "rows with a note first" is a filter.
    sortable: false,
    signedInOnly: true
  },
  {
    // 3%, from the top-ranked album. `artists.image_url` is one placeholder
    // repeated across every row, so it is not used.
    id: 'imageUrl',
    label: 'Artwork',
    group: 'Identity',
    defaultVisible: false,
    sortable: false
  },
  {
    id: 'genres',
    label: 'Genres',
    group: 'Genres',
    defaultVisible: true,
    sortable: false
  },
  {
    id: 'topGenre',
    label: 'Top genre',
    group: 'Genres',
    defaultVisible: false,
    sortable: true
  },
  {
    id: 'genreCount',
    label: 'Genre count',
    group: 'Genres',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'bestGenreRank',
    label: 'Best genre rank',
    group: 'Genres',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    // 10% -- global figures only.
    id: 'listeners',
    label: 'Listeners',
    group: 'Popularity',
    defaultVisible: true,
    sortable: true,
    numeric: true
  },
  {
    id: 'playcount',
    label: 'Plays',
    group: 'Popularity',
    defaultVisible: true,
    sortable: true,
    numeric: true
  },
  {
    id: 'playsPerListener',
    label: 'Plays/listener',
    group: 'Popularity',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'globalRank',
    label: 'Global #',
    group: 'Popularity',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    // Of the 54 country charts ingested; 8,170 artists measure a genuine zero.
    id: 'countries',
    label: 'Countries',
    group: 'Reach',
    defaultVisible: true,
    sortable: true,
    numeric: true
  },
  {
    id: 'topCountries',
    label: 'Top countries',
    group: 'Reach',
    defaultVisible: false,
    sortable: false
  },
  {
    id: 'bestCountry',
    label: 'Best country',
    group: 'Reach',
    defaultVisible: false,
    sortable: true
  },
  {
    id: 'bestCountryRank',
    label: 'Best country rank',
    group: 'Reach',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    // "Known", not "Tracks": this counts what the ingest has seen, which for a
    // geo-discovered artist is one track rather than a discography.
    id: 'trackCount',
    label: 'Known tracks',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'albumCount',
    label: 'Known albums',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'topTrack',
    label: 'Top track',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true
  },
  {
    id: 'topAlbum',
    label: 'Top album',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true
  },
  {
    id: 'trackPlaycount',
    label: 'Track plays',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'avgDurationMs',
    label: 'Avg length',
    group: 'Catalog',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'chartEntries',
    label: 'Chart entries',
    group: 'Chart activity',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'artistAppearances',
    label: 'As artist',
    group: 'Chart activity',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'trackAppearances',
    label: 'Via tracks',
    group: 'Chart activity',
    defaultVisible: false,
    sortable: true,
    numeric: true
  },
  {
    id: 'mbid',
    label: 'MusicBrainz',
    group: 'Identity',
    defaultVisible: false,
    sortable: false
  }
] as const satisfies readonly (ColumnCatalogEntry & { group: ColumnGroup })[]

type CatalogEntry = (typeof ARTIST_COLUMN_CATALOG)[number]

export type ArtistColumnId = CatalogEntry['id']

export type ArtistSortField = Extract<CatalogEntry, { sortable: true }>['id']

export const SORT_FIELDS: readonly ArtistSortField[] =
  ARTIST_COLUMN_CATALOG.filter(entry => entry.sortable).map(
    entry => entry.id
  ) as ArtistSortField[]

/**
 * Gating `enableSorting` on this stops a header click from sending a `sort`
 * the route silently falls back on -- which would show an arrow on one column
 * while Postgres ordered by another.
 */
export const SORTABLE_COLUMN_IDS = new Set<string>(SORT_FIELDS)

export const NUMERIC_COLUMN_IDS = new Set<string>(
  ARTIST_COLUMN_CATALOG.filter(
    entry => 'numeric' in entry && entry.numeric
  ).map(entry => entry.id)
)

/** Catalog label by id, for the surfaces that name a column outside the grid. */
export const ARTIST_COLUMN_LABELS = new Map<string, string>(
  ARTIST_COLUMN_CATALOG.map(entry => [entry.id as string, entry.label])
)

/** Catalog group by id, for the configure-columns modal's sections. */
export const ARTIST_COLUMN_GROUPS = new Map<string, string>(
  ARTIST_COLUMN_CATALOG.map(entry => [
    entry.id as string,
    entry.group as string
  ])
)

export const SIGNED_IN_ONLY_COLUMN_IDS = new Set<string>(
  ARTIST_COLUMN_CATALOG.filter(
    entry => 'signedInOnly' in entry && entry.signedInOnly
  ).map(entry => entry.id)
)

/** Stable empty identity, so the signed-in branch is not a fresh Set. */
export const NO_HIDDEN_COLUMN_IDS = new Set<string>()

export const LOCKED_COLUMN_ID: ArtistColumnId =
  ARTIST_COLUMN_CATALOG.find(entry => 'locked' in entry && entry.locked)?.id ??
  'name'

/** Old id -> current id. Kept indefinitely; see `mergeColumnConfig`. */
const COLUMN_RENAMES: Readonly<Record<string, string>> = {}

const defaultColumnPrefs = (): ColumnPref[] =>
  ARTIST_COLUMN_CATALOG.map(entry => ({
    id: entry.id,
    visible: entry.defaultVisible
  }))

/** Evaluated once so the fallback identity stays stable across renders. */
export const DEFAULT_ARTIST_COLUMN_PREFS: ColumnPref[] = defaultColumnPrefs()

export const mergeColumnConfig = (
  saved: readonly ColumnPref[] | null
): ColumnPref[] => {
  if (!saved || saved.length === 0) return defaultColumnPrefs()

  const byId = new Map<string, ColumnCatalogEntry>(
    ARTIST_COLUMN_CATALOG.map(entry => [entry.id as string, entry])
  )
  const placed = new Set<string>()
  const merged: ColumnPref[] = []

  for (const pref of saved) {
    const id = COLUMN_RENAMES[pref.id] ?? pref.id
    const entry = byId.get(id)
    if (!entry || placed.has(id)) continue

    placed.add(id)
    merged.push({ id, visible: entry.locked ? true : pref.visible })
  }

  // Nothing in common with the catalog -- no intent left to preserve.
  if (merged.length === 0) return defaultColumnPrefs()

  let anchorId: string | null = null

  for (const entry of ARTIST_COLUMN_CATALOG) {
    if (placed.has(entry.id)) {
      anchorId = entry.id
      continue
    }

    const at =
      anchorId === null ? 0 : merged.findIndex(pref => pref.id === anchorId) + 1

    merged.splice(at, 0, { id: entry.id, visible: entry.defaultVisible })
    placed.add(entry.id)
    anchorId = entry.id
  }

  if (!merged.some(pref => pref.visible)) return defaultColumnPrefs()

  return merged
}
