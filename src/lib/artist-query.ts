import type { ArtistSortField } from './artist-columns'

export type { ArtistSortField } from './artist-columns'

export type SortDirection = 'asc' | 'desc'

export const DEFAULT_LIMIT = 25

export const NOTE_MAX_LENGTH = 2000

export const DEFAULT_SORT: ArtistSortField = 'playcount'
export const DEFAULT_DIRECTION: SortDirection = 'desc'

export type ArtistQuery = {
  limit?: number
  offset?: number
  sort?: ArtistSortField
  direction?: SortDirection
  search?: string
}
