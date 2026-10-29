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
import { useUser } from './use-user'

export type { ArtistPage, ArtistPatch }

export const artistKeys = {
  all: ['artists'] as const,
  owner: (ownerKey: string) => [...artistKeys.all, ownerKey] as const,
  page: (ownerKey: string, params: Required<ArtistQuery>) =>
    [...artistKeys.owner(ownerKey), params] as const
}

export const useArtists = ({
  limit = DEFAULT_LIMIT,
  offset = 0,
  sort = DEFAULT_SORT,
  direction = DEFAULT_DIRECTION,
  search = ''
}: ArtistQuery = {}) => {
  const { ownerKey, isLoading } = useUser()

  return useQuery({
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

    enabled: !isLoading,
    placeholderData: keepPreviousData
  })
}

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

const invalidateReorderedPages = (
  queryClient: QueryClient,
  ownerKey: string,
  patch: ArtistPatch
) =>
  queryClient.invalidateQueries({
    queryKey: artistKeys.owner(ownerKey),
    predicate: ({ state }) => {
      const page = state.data as ArtistPage | undefined
      console.log('page', {
        page,
        patch,
        isTrue: page !== undefined && page.sort in patch
      })
      return page !== undefined && page.sort in patch
    }
  })

const errorFrom = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => null)) as {
    error?: string
  } | null
  return new Error(payload?.error ?? `${fallback} (${response.status})`)
}

const useArtistPatchMutation = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<ArtistPatch>,
  optimisticPatch: (variables: TVariables) => ArtistPatch
) => {
  const queryClient = useQueryClient()
  const { ownerKey } = useUser()

  return useMutation({
    mutationFn,
    onMutate: async (variables: TVariables) => {
      await queryClient.cancelQueries({ queryKey: artistKeys.owner(ownerKey) })
      const previous = queryClient.getQueriesData<ArtistPage>({
        queryKey: artistKeys.owner(ownerKey)
      })

      patchCachedPages(queryClient, ownerKey, optimisticPatch(variables))
      return { previous }
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, page]) =>
        queryClient.setQueryData(key, page)
      )
    },
    onSuccess: patch => {
      patchCachedPages(queryClient, ownerKey, patch)
      invalidateReorderedPages(queryClient, ownerKey, patch)
    }
  })
}

type FavoriteVariables = { artistId: string; favorited: boolean }

export const useToggleArtistFavorite = () =>
  useArtistPatchMutation(
    async ({ artistId, favorited }: FavoriteVariables) => {
      const response = await fetch(
        `/api/artists/${encodeURIComponent(artistId)}/favorite`,
        { method: favorited ? 'PUT' : 'DELETE' }
      )

      if (!response.ok) {
        throw await errorFrom(response, 'Could not save that favorite')
      }

      return (await response.json()) as ArtistPatch
    },
    ({ artistId, favorited }) => ({ artistId, favorited })
  )

type NoteVariables = { artistId: string; body: string }

export const useSaveArtistNote = () =>
  useArtistPatchMutation(
    async ({ artistId, body }: NoteVariables) => {
      const response = await fetch(
        `/api/artists/${encodeURIComponent(artistId)}/ote`,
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
    ({ artistId, body }) => ({ artistId, notes: body.trim() || null })
  )
