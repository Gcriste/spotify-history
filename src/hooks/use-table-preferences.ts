'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorFrom } from '@/lib/api'
import { useUser } from './use-user'

export type ColumnConfigResponse = {
  /** The chosen column ids, in display order. */
  columns: string[]
  saved: boolean
  /** False when signed out: the modal offers "Apply" instead of "Save". */
  canSave: boolean
}

const tablePreferenceKeys = {
  all: ['table-preferences'] as const,
  // Keyed by owner so signing in/out refetches, and one user's layout is never
  // served to whoever signs in next in the same tab.
  byOwner: (ownerKey: string) => [...tablePreferenceKeys.all, ownerKey] as const
}

/**
 * This cache entry is the single source of truth for the applied layout.
 * "Apply" writes the cache; "Save" writes the cache and the database.
 */
export const useColumnConfig = () => {
  const { ownerKey, isLoading } = useUser()

  return useQuery({
    queryKey: tablePreferenceKeys.byOwner(ownerKey),
    queryFn: async (): Promise<ColumnConfigResponse> => {
      const response = await fetch('/api/table-preferences')

      if (!response.ok) {
        throw await errorFrom(response, 'Could not load your column layout')
      }

      return response.json()
    },
    enabled: !isLoading,
    staleTime: Infinity,
    // Default gcTime would drop an applied layout after five minutes with no
    // observers, snapping a signed-out visitor back to defaults on return.
    gcTime: Infinity,
    retry: false
  })
}

export const useSaveColumnConfig = () => {
  const queryClient = useQueryClient()
  const { ownerKey } = useUser()

  return useMutation({
    mutationFn: async (columns: string[]): Promise<ColumnConfigResponse> => {
      const response = await fetch('/api/table-preferences', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ columns })
      })

      if (!response.ok) {
        throw await errorFrom(response, 'Could not save your column layout')
      }

      return (await response.json()) as ColumnConfigResponse
    },
    meta: { errorToast: false },
    onSuccess: response => {
      queryClient.setQueryData(tablePreferenceKeys.byOwner(ownerKey), response)
    }
  })
}

export const useApplyColumnConfig = () => {
  const queryClient = useQueryClient()
  const { ownerKey } = useUser()

  return (columns: string[]) => {
    queryClient.setQueryData<ColumnConfigResponse>(
      tablePreferenceKeys.byOwner(ownerKey),
      previous =>
        previous
          ? { ...previous, columns }
          : { columns, saved: false, canSave: false }
    )
  }
}
