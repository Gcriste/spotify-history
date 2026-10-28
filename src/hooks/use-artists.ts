'use client'

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient
} from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import {
  DEFAULT_DIRECTION,
  DEFAULT_LIMIT,
  DEFAULT_SORT
} from '@/lib/artist-query'
import type { ArtistQuery } from '@/lib/artist-query'
import type { ArtistPage, ArtistPatch } from '@/lib/artists'

/**
 * Type-only import from a `server-only` module.
 *
 * `src/lib/artists.ts` imports `server-only`, which throws if it is ever
 * pulled into a client bundle -- but `import type` is erased at compile time,
 * so no runtime import exists and the guard is never tripped. This keeps the
 * response contract defined in exactly one place.
 *
 * The *request* contract lives in `@/lib/artist-query` instead, which carries
 * no `server-only` marker, because the defaults below are values rather than
 * types and so cannot be erased the same way.
 */
export type { ArtistPage, ArtistPatch }

export const artistKeys = {
  all: ['artists'] as const,
  /**
   * Owner before params, so a mutation can patch every cached page for one
   * user with a prefix filter and never touch another account's pages. Without
   * the owner here, the key is byte-identical across a sign-out and React
   * Query would serve one user's favorites to the next.
   */
  owner: (ownerKey: string) => [...artistKeys.all, ownerKey] as const,
  // Every param is part of the key: a sort click or a new search term is a
  // different page of results, not a stale copy of the same one.
  page: (ownerKey: string, params: Required<ArtistQuery>) =>
    [...artistKeys.owner(ownerKey), params] as const
}

export const useArtists = (
  ownerKey: string,
  {
    limit = DEFAULT_LIMIT,
    offset = 0,
    sort = DEFAULT_SORT,
    direction = DEFAULT_DIRECTION,
    search = ''
  }: ArtistQuery = {},
  enabled = true
) =>
  useQuery({
    queryKey: artistKeys.page(ownerKey, {
      limit,
      offset,
      sort,
      direction,
      search
    }),
    queryFn: async (): Promise<ArtistPage> => {
      // `ownerKey` is deliberately not sent -- the server reads the session.
      const query = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        sort,
        dir: direction
      })
      if (search) query.set('search', search)

      const response = await fetch(`/api/artists?${query}`)

      if (!response.ok) {
        throw new Error(`Could not load artists (${response.status})`)
      }

      return response.json()
    },
    // Without this the session is still resolving, so every load would fire a
    // second request at `ownerKey: ''` and cache a signed-out page forever.
    enabled,
    // Without this, every sort click or keystroke drops back to the loading
    // state and the table collapses to zero height. `keepPreviousData` holds
    // the previous page on screen and flags it via `isPlaceholderData`.
    placeholderData: keepPreviousData
  })

/**
 * Applies a patch to one artist wherever it sits in the cache.
 *
 * Several pages for one owner are cached at once -- the search results, the
 * page `keepPreviousData` is holding, and whatever was paged through -- so a
 * star click has to reach all of them or paging back shows the old state.
 */
const patchCachedPages = (
  queryClient: QueryClient,
  ownerKey: string,
  patch: ArtistPatch
) =>
  queryClient.setQueriesData<ArtistPage>(
    { queryKey: artistKeys.owner(ownerKey) },
    page => {
      if (!page) return page

      const index = page.rows.findIndex(row => row.artistId === patch.artistId)
      // Same reference when the artist is not on this page: a fresh object
      // would repaint every cached page on every click.
      if (index === -1) return page

      const rows = page.rows.slice()
      rows[index] = { ...rows[index], ...patch }
      return { ...page, rows }
    }
  )

const errorFrom = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => null)) as {
    error?: string
  } | null
  return new Error(payload?.error ?? `${fallback} (${response.status})`)
}

type FavoriteVariables = { artistId: string; favorited: boolean }

/**
 * Optimistic with rollback. The snapshot is the whole owner subtree because
 * `patchCachedPages` may have touched several entries.
 */
export const useToggleArtistFavorite = (ownerKey: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ artistId, favorited }: FavoriteVariables) => {
      const response = await fetch(
        `/api/artists/${encodeURIComponent(artistId)}/favorite`,
        { method: favorited ? 'PUT' : 'DELETE' }
      )

      if (!response.ok) {
        throw await errorFrom(response, 'Could not save that favorite')
      }

      return (await response.json()) as ArtistPatch
    },
    onMutate: async ({ artistId, favorited }: FavoriteVariables) => {
      await queryClient.cancelQueries({ queryKey: artistKeys.owner(ownerKey) })
      const previous = queryClient.getQueriesData<ArtistPage>({
        queryKey: artistKeys.owner(ownerKey)
      })

      patchCachedPages(queryClient, ownerKey, { artistId, favorited })
      return { previous }
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, page]) =>
        queryClient.setQueryData(key, page)
      )
    },
    onSuccess: patch => patchCachedPages(queryClient, ownerKey, patch)
  })
}

type NoteVariables = { artistId: string; body: string }

export const useSaveArtistNote = (ownerKey: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ artistId, body }: NoteVariables) => {
      const response = await fetch(
        `/api/artists/${encodeURIComponent(artistId)}/note`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ body })
        }
      )

      if (!response.ok) {
        throw await errorFrom(response, 'Could not save that note')
      }

      return (await response.json()) as ArtistPatch
    },
    onMutate: async ({ artistId, body }: NoteVariables) => {
      await queryClient.cancelQueries({ queryKey: artistKeys.owner(ownerKey) })
      const previous = queryClient.getQueriesData<ArtistPage>({
        queryKey: artistKeys.owner(ownerKey)
      })

      // Mirrors the server's normalisation, so the optimistic value and the
      // confirmed one are the same string.
      const trimmed = body.trim()
      patchCachedPages(queryClient, ownerKey, {
        artistId,
        notes: trimmed || null
      })
      return { previous }
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, page]) =>
        queryClient.setQueryData(key, page)
      )
    },
    onSuccess: patch => patchCachedPages(queryClient, ownerKey, patch)
  })
}
