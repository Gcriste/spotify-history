/**
 * The /api/artists query contract, shared by both sides of the wire.
 *
 * Deliberately free of `server-only`, unlike `./artists`. The client needs the
 * default sort as a *value*, not just a type, so the `import type` erasure
 * trick that `use-artists` relies on for `ArtistPage` cannot carry it. Keeping
 * the whitelists here means the route, the SQL and the hook all agree by
 * construction instead of by three copies of the same literals.
 *
 * Only what both sides genuinely need. The sort whitelist lives in
 * `./artist-columns`, derived from the column catalog so a column cannot be
 * declared sortable in one place and omitted from the other; the bounds a
 * request is validated against live in `./params`, which is `server-only`
 * because nothing in the browser consults them.
 */

import type { ArtistSortField } from './artist-columns'

export type { ArtistSortField } from './artist-columns'

export type SortDirection = 'asc' | 'desc'

export const DEFAULT_LIMIT = 50

/**
 * Matches the `artist_notes_body_length` check. Lives here, not in
 * `./artist-notes`, because that module is `server-only` and the textarea
 * needs this as a value.
 */
export const NOTE_MAX_LENGTH = 2000

/** Annotated, so a default that is not actually sortable fails to compile. */
export const DEFAULT_SORT: ArtistSortField = 'playcount'
export const DEFAULT_DIRECTION: SortDirection = 'desc'

export type ArtistQuery = {
  limit?: number
  offset?: number
  sort?: ArtistSortField
  direction?: SortDirection
  search?: string
}
