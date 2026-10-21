'use client'

import { useQuery } from '@tanstack/react-query'
import type { ArtistPage } from '@/lib/artists'

/**
 * Type-only import from a `server-only` module.
 *
 * `src/lib/artists.ts` imports `server-only`, which throws if it is ever
 * pulled into a client bundle -- but `import type` is erased at compile time,
 * so no runtime import exists and the guard is never tripped. This keeps the
 * response contract defined in exactly one place.
 */
export type { ArtistPage }

export const artistKeys = {
  all: ['artists'] as const,
  page: (limit: number, offset: number) =>
    [...artistKeys.all, { limit, offset }] as const
}

export const useArtists = (limit = 50, offset = 0) =>
  useQuery({
    queryKey: artistKeys.page(limit, offset),
    queryFn: async (): Promise<ArtistPage> => {
      const response = await fetch(
        `/api/artists?limit=${limit}&offset=${offset}`
      )

      if (!response.ok) {
        throw new Error(`Could not load artists (${response.status})`)
      }

      return response.json()
    }
  })
