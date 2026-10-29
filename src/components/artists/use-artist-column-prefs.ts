import { useCallback, useMemo, useState } from 'react'
import {
  useApplyColumnConfig,
  useColumnConfig,
  useSaveColumnConfig
} from '@/hooks/use-table-preferences'
import {
  DEFAULT_ARTIST_COLUMN_PREFS,
  NO_HIDDEN_COLUMN_IDS,
  SIGNED_IN_ONLY_COLUMN_IDS
} from '@/lib/artist-columns'
import type { ColumnPref } from '@/lib/table-preferences-query'

type Options = {
  ownerKey: string
  isSignedIn: boolean
  enabled: boolean
  activeSortId: string | undefined
  onSortedColumnHidden: (notice: string) => void
}

export const useArtistColumnPrefs = ({
  ownerKey,
  isSignedIn,
  enabled,
  activeSortId,
  onSortedColumnHidden
}: Options) => {
  const [configOpen, setConfigOpen] = useState(false)

  const prefs = useColumnConfig(ownerKey, 'artists', enabled)
  const applyColumns = useApplyColumnConfig(ownerKey, 'artists')
  const saveColumns = useSaveColumnConfig(ownerKey, 'artists')

  const hiddenColumnIds = isSignedIn
    ? NO_HIDDEN_COLUMN_IDS
    : SIGNED_IN_ONLY_COLUMN_IDS

  // A failed preference lookup must not replace a working public page.
  const columns = prefs.data?.columns ?? DEFAULT_ARTIST_COLUMN_PREFS

  const columnOrder = useMemo(() => columns.map(pref => pref.id), [columns])

  /**
   * The one answer to "which columns are on screen" for the surfaces outside the
   * grid -- the header count and the chart's measure list. Equal by construction
   * to `table.getVisibleLeafColumns()`: `mergeColumnConfig` is total over the
   * catalog, so every column def has an explicit entry here.
   */
  const visibleColumnIds = useMemo(
    () =>
      columns
        .filter(pref => pref.visible && !hiddenColumnIds.has(pref.id))
        .map(pref => pref.id),
    [columns, hiddenColumnIds]
  )

  const columnVisibility = useMemo(
    () =>
      Object.fromEntries(
        columns.map(pref => [
          pref.id,
          // Explicitly false, never omitted: TanStack reads a missing key as
          // visible, so dropping these would show them rather than hide them.
          pref.visible && !hiddenColumnIds.has(pref.id)
        ])
      ),
    [columns, hiddenColumnIds]
  )

  /**
   * Hiding the sorted column strands the grid: `enableSortingRemoval: false`
   * means no control is left that can clear it, so it would be ordered by an
   * invisible column with no way back.
   */
  const handleApply = useCallback(
    (next: ColumnPref[]) => {
      applyColumns(next)

      if (
        activeSortId &&
        !next.some(pref => pref.visible && pref.id === activeSortId)
      ) {
        onSortedColumnHidden(
          'Sorting reset to Plays — the column it used was hidden.'
        )
      }
    },
    [activeSortId, applyColumns, onSortedColumnHidden]
  )

  const handleSave = useCallback(
    (next: ColumnPref[]) => saveColumns.mutateAsync(next),
    [saveColumns]
  )

  const handleOpen = useCallback(() => setConfigOpen(true), [])
  const handleClose = useCallback(() => {
    setConfigOpen(false)
    saveColumns.reset()
  }, [saveColumns])

  return {
    columns,
    columnOrder,
    columnVisibility,
    visibleColumnIds,
    hiddenColumnIds,
    isPending: prefs.isPending,
    configOpen,
    canSave: prefs.data?.canSave ?? false,
    saving: saveColumns.isPending,
    saveError: saveColumns.error?.message,
    handleApply,
    handleSave,
    handleOpen,
    handleClose
  }
}
