'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ColumnPref, TableKey } from '@/lib/table-preferences-query'

export type ColumnConfigResponse = {
  tableKey: TableKey
  columns: ColumnPref[]
  saved: boolean
  /** False when signed out: the modal offers "Apply" instead of "Save". */
  canSave: boolean
}

export const tablePreferenceKeys = {
  all: ['table-preferences'] as const,
  // Keyed by owner so signing in/out refetches, and one user's layout is never
  // served to whoever signs in next in the same tab.
  byTable: (ownerKey: string, tableKey: TableKey) =>
    [...tablePreferenceKeys.all, ownerKey, tableKey] as const
}

/**
 * This cache entry is the single source of truth for the applied layout.
 * "Apply" writes the cache; "Save" writes the cache and the database.
 */
export const useColumnConfig = (
  ownerKey: string,
  tableKey: TableKey,
  enabled = true
) =>
  useQuery({
    queryKey: tablePreferenceKeys.byTable(ownerKey, tableKey),
    queryFn: async (): Promise<ColumnConfigResponse> => {
      const response = await fetch(
        `/api/table-preferences?table=${encodeURIComponent(tableKey)}`
      )

      if (!response.ok) {
        throw new Error(
          `Could not load your column layout (${response.status})`
        )
      }

      return response.json()
    },
    enabled,
    staleTime: Infinity,
    // Default gcTime would drop an applied layout after five minutes with no
    // observers, snapping a signed-out visitor back to defaults on return.
    gcTime: Infinity,
    retry: false
  })

export const useSaveColumnConfig = (ownerKey: string, tableKey: TableKey) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (
      columns: ColumnPref[]
    ): Promise<ColumnConfigResponse> => {
      const response = await fetch(
        `/api/table-preferences?table=${encodeURIComponent(tableKey)}`,
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ columns })
        }
      )

      const payload = await response.json().catch(() => null)

      if (!response.ok) {
        throw new Error(
          (payload as { error?: string } | null)?.error ??
            `Could not save your column layout (${response.status})`
        )
      }

      return payload as ColumnConfigResponse
    },
    onSuccess: response => {
      queryClient.setQueryData(
        tablePreferenceKeys.byTable(ownerKey, tableKey),
        response
      )
    }
  })
}

export const useApplyColumnConfig = (ownerKey: string, tableKey: TableKey) => {
  const queryClient = useQueryClient()

  return (columns: ColumnPref[]) => {
    queryClient.setQueryData<ColumnConfigResponse>(
      tablePreferenceKeys.byTable(ownerKey, tableKey),
      previous =>
        previous
          ? { ...previous, columns }
          : { tableKey, columns, saved: false, canSave: false }
    )
  }
}
