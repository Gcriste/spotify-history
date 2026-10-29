import { useArtists } from '@/hooks/use-artists'
import { DEFAULT_LIMIT } from '@/lib/artist-query'
import type { ArtistQuery } from '@/lib/artist-query'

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
    rows: data?.rows ?? [],
    total,
    totalPages: Math.ceil(total / pageSize),
    firstRow,
    lastRow: Math.min(firstRow + (data?.rows.length ?? 0) - 1, total),
    isLoading,
    isPlaceholderData,
    error
  }
}
