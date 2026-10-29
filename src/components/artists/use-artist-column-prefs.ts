import { useCallback, useMemo, useState } from 'react'
import {
  useApplyColumnConfig,
  useColumnConfig,
  useSaveColumnConfig
} from '@/hooks/use-table-preferences'
import { useUser } from '@/hooks/use-user'
import {
  ARTIST_COLUMN_IDS,
  DEFAULT_ARTIST_COLUMN_IDS,
  NO_HIDDEN_COLUMN_IDS,
  SIGNED_IN_ONLY_COLUMN_IDS
} from '@/lib/artist-columns'

type Options = {
  sortId: string
  onSortedColumnHidden: (notice: string) => void
}

export const useArtistColumnPrefs = ({
  sortId,
  onSortedColumnHidden
}: Options) => {
  const [configOpen, setConfigOpen] = useState(false)
  const { isSignedIn } = useUser()

  const prefs = useColumnConfig()
  const applyColumns = useApplyColumnConfig()
  const saveColumns = useSaveColumnConfig()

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

      if (!next.includes(sortId)) {
        onSortedColumnHidden(
          'Sorting reset to Plays — the column it used was hidden.'
        )
      }
    },
    [applyColumns, onSortedColumnHidden, sortId]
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
