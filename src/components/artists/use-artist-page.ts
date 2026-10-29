import { useArtists } from '@/hooks/use-artists'
import { DEFAULT_LIMIT } from '@/lib/artist-query'
import type { ArtistQuery } from '@/lib/artist-query'
import type { ArtistRow } from '@/lib/artists'

const EMPTY_ROWS: ArtistRow[] = []

/**
 * The query plus the arithmetic that turns an offset into "showing 51-100 of
 * 10,012", so the grid never computes a row number itself.
 */
export const useArtistPage = (
  ownerKey: string,
  query: ArtistQuery,
  enabled: boolean
) => {
  const { data, isLoading, isPlaceholderData, error } = useArtists(
    ownerKey,
    query,
    enabled
  )

  const total = data?.total ?? 0
  const pageSize = query.limit ?? DEFAULT_LIMIT
  const pageIndex = (query.offset ?? 0) / pageSize
  const firstRow = pageIndex * pageSize + 1

  return {
    rows: data?.rows ?? EMPTY_ROWS,
    total,
    totalPages: Math.ceil(total / pageSize),
    firstRow,
    lastRow: Math.min(firstRow + (data?.rows.length ?? 0) - 1, total),
    isLoading,
    isPlaceholderData,
    error
  }
}
