import { useCallback, useMemo, useState } from 'react'
import {
  useApplyColumnConfig,
  useColumnConfig,
  useSaveColumnConfig
} from '@/hooks/use-table-preferences'
import {
  ARTIST_COLUMN_IDS,
  DEFAULT_ARTIST_COLUMN_IDS,
  NO_HIDDEN_COLUMN_IDS,
  SIGNED_IN_ONLY_COLUMN_IDS
} from '@/lib/artist-columns'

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

  const prefs = useColumnConfig(ownerKey, enabled)
  const applyColumns = useApplyColumnConfig(ownerKey)
  const saveColumns = useSaveColumnConfig(ownerKey)

  const hiddenColumnIds = isSignedIn
    ? NO_HIDDEN_COLUMN_IDS
    : SIGNED_IN_ONLY_COLUMN_IDS

  const columns = prefs.data?.columns ?? DEFAULT_ARTIST_COLUMN_IDS

  const visibleColumnIds = useMemo(
    () => columns.filter(id => !hiddenColumnIds.has(id)),
    [columns, hiddenColumnIds]
  )
  const columnVisibility = useMemo(() => {
    const shown = new Set(visibleColumnIds)

    return Object.fromEntries(ARTIST_COLUMN_IDS.map(id => [id, shown.has(id)]))
  }, [visibleColumnIds])

  const handleApply = useCallback(
    (next: string[]) => {
      applyColumns(next)

      if (activeSortId && !next.includes(activeSortId)) {
        onSortedColumnHidden(
          'Sorting reset to Plays — the column it used was hidden.'
        )
      }
    },
    [activeSortId, applyColumns, onSortedColumnHidden]
  )

  const handleSave = useCallback(
    (next: string[]) => saveColumns.mutateAsync(next),
    [saveColumns]
  )

  const handleOpen = useCallback(() => setConfigOpen(true), [])
  const handleClose = useCallback(() => {
    setConfigOpen(false)
    saveColumns.reset()
  }, [saveColumns])

  return {
    columns,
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
