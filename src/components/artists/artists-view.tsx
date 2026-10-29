'use client'

import { useCallback, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { FaChartBar, FaColumns, FaTable } from 'react-icons/fa'
import {
  Button,
  Dropdown,
  Flex,
  Pagination,
  Text,
  ToggleGroup
} from '@/components/common'
import { artistKeys } from '@/hooks/use-artists'
import { useUser } from '@/hooks/use-user'
import { ARTIST_COLUMN_LABELS } from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'
import ArtistsChart from './chart/artists-chart'
import ArtistsTable from './table/artists-table'
import ColumnConfigModal from './column-config-modal'
import { ArtistsTableContext } from './context'
import { ArtistDetailModal } from './detail-modal'
import { useArtistColumnPrefs } from './use-artist-column-prefs'
import { useArtistPage } from './use-artist-page'
import { useArtistQueryState } from './use-artist-query-state'
import type { Mode } from './use-artist-query-state'
import { useChartMeasure } from './chart/use-chart-measure'
import type { ChartMeasure } from './chart/use-chart-measure'

// Module scope: `react-perf` flags a fresh array prop, and both controls
// memoise their configs on `[options, optionToConfig]`.
const MODES: Mode[] = ['table', 'chart']
const MODE_LABELS: Record<Mode, string> = { table: 'Table', chart: 'Chart' }

const modeToConfig = (mode: Mode) => ({
  id: mode,
  text: MODE_LABELS[mode],
  jsx: (
    <span className="inline-flex items-center gap-2">
      {mode === 'table' ? <FaTable aria-hidden /> : <FaChartBar aria-hidden />}
      {MODE_LABELS[mode]}
    </span>
  )
})

const measureToConfig = (measure: ChartMeasure) => ({
  id: measure.id,
  text: measure.label
})

const ArtistsView = () => {
  /**
   * The whole record, not an id. TanStack's `rowSelection` resolves ids only
   * against the rows currently in `data`, and with `manualPagination` that is
   * one 50-row page -- so paging away from a selected artist would empty the
   * selection. Holding the row itself means it outlives its page for free.
   */
  const [selectedArtist, setSelectedArtist] = useState<ArtistRow | null>(null)

  const queryClient = useQueryClient()
  const { user, isSignedIn, isLoading: sessionLoading } = useUser()
  const ownerKey = user?.id ?? ''

  const {
    query,
    sorting,
    pageIndex,
    pageSize,
    searchInput,
    search,
    sortNotice,
    activeSortId,
    sortedByFavorite,
    mode,
    handleSearchChange,
    handleSortingChange,
    handlePageChange,
    handlePageSizeChange,
    handleModeChange,
    resetSort
  } = useArtistQueryState(isSignedIn)

  const prefs = useArtistColumnPrefs({
    ownerKey,
    isSignedIn,
    enabled: !sessionLoading,
    activeSortId,
    onSortedColumnHidden: resetSort
  })

  const page = useArtistPage(ownerKey, query, !sessionLoading)

  const { measures, measure, handleMeasureChange } = useChartMeasure({
    visibleColumnIds: prefs.visibleColumnIds,
    activeSortId,
    onSortingChange: handleSortingChange
  })

  /**
   * `manualSorting` means an optimistic patch does not reorder, so with
   * `sort=favorited` the page would silently disagree with its own ordering
   * and the offsets would shift. Refetch only on the sort where that matters.
   */
  const handleFavoriteSettled = useCallback(() => {
    if (!sortedByFavorite) return
    queryClient.invalidateQueries({ queryKey: artistKeys.owner(ownerKey) })
  }, [ownerKey, queryClient, sortedByFavorite])

  const tableContext = useMemo(
    () => ({ ownerKey, onFavoriteSettled: handleFavoriteSettled }),
    [handleFavoriteSettled, ownerKey]
  )

  const handleCloseDetail = useCallback(() => setSelectedArtist(null), [])

  // The grid row toggles its own selection; a bar reports the artist it is, so
  // the toggle lives here instead.
  const handleChartSelect = useCallback(
    (artist: ArtistRow) =>
      setSelectedArtist(current =>
        current?.artistId === artist.artistId ? null : artist
      ),
    []
  )

  // Was fixed at 50, so at page size 10 the loading state stood five times
  // taller than the content that replaced it.
  const skeletonRows = useMemo(
    () => Array.from({ length: pageSize }, (_, index) => index),
    [pageSize]
  )

  // The layout is as much a precondition for drawing a row as the data is.
  const showSkeleton = page.isLoading || sessionLoading || prefs.isPending

  if (page.error) {
    return <Text variant="error">{page.error.message}</Text>
  }

  return (
    <ArtistsTableContext.Provider value={tableContext}>
      <Flex direction="col" gap="gap-4" className="w-full">
        <Flex justify="between" align="center" className="w-full">
          <input
            type="search"
            value={searchInput}
            onChange={handleSearchChange}
            placeholder="Search artists..."
            aria-label="Search artists"
            className="w-full max-w-sm rounded border-border-strong text-sm focus:border-primary focus:ring-primary"
          />
          <div className="flex items-center gap-2">
            {mode === 'chart' && measures.length > 0 && (
              <Dropdown
                options={measures}
                value={measure}
                onChange={handleMeasureChange}
                optionToConfig={measureToConfig}
                size="small"
                ariaLabel="Chart measure"
                className="w-40"
              />
            )}
            <ToggleGroup
              options={MODES}
              value={mode}
              onChange={handleModeChange}
              optionToConfig={modeToConfig}
              size="small"
              ariaLabel="Artists view"
            />
            <Button variant="outline" size="small" onClick={prefs.handleOpen}>
              <span className="inline-flex items-center gap-2">
                <FaColumns aria-hidden />
                Edit Columns ({prefs.visibleColumnIds.length})
              </span>
            </Button>
          </div>
        </Flex>

        {sortNotice && (
          <Text variant="caption" size="small">
            {sortNotice}
          </Text>
        )}

        {mode === 'table' ? (
          <ArtistsTable
            rows={page.rows}
            sorting={sorting}
            columnOrder={prefs.columnOrder}
            columnVisibility={prefs.columnVisibility}
            total={page.total}
            search={search}
            skeletonRows={skeletonRows}
            showSkeleton={showSkeleton}
            isPlaceholderData={page.isPlaceholderData}
            selectedArtistId={selectedArtist?.artistId}
            onSortingChange={handleSortingChange}
            onSelect={setSelectedArtist}
          />
        ) : (
          <ArtistsChart
            rows={page.rows}
            measure={measure}
            orderedBy={
              activeSortId ? ARTIST_COLUMN_LABELS.get(activeSortId) : undefined
            }
            descending={sorting[0]?.desc ?? true}
            firstRow={page.firstRow}
            total={page.total}
            search={search}
            skeletonRows={skeletonRows}
            showSkeleton={showSkeleton}
            isPlaceholderData={page.isPlaceholderData}
            selectedArtistId={selectedArtist?.artistId}
            onSelect={handleChartSelect}
            onConfigureColumns={prefs.handleOpen}
          />
        )}

        {page.totalPages > 0 && (
          <Flex direction="col" align="center" gap="gap-2" className="w-full">
            <Pagination
              currentPage={pageIndex + 1}
              totalPages={page.totalPages}
              onPageChange={handlePageChange}
              pageSize={pageSize}
              onPageSizeChange={handlePageSizeChange}
            />
            <Text variant="caption" size="small">
              Showing {page.firstRow.toLocaleString()}&ndash;
              {page.lastRow.toLocaleString()} of {page.total.toLocaleString()}{' '}
              artists
            </Text>
          </Flex>
        )}
      </Flex>

      {prefs.configOpen && (
        <ColumnConfigModal
          columns={prefs.columns}
          canSave={prefs.canSave}
          saving={prefs.saving}
          error={prefs.saveError}
          hiddenColumnIds={prefs.hiddenColumnIds}
          onApply={prefs.handleApply}
          onSave={prefs.handleSave}
          onClose={prefs.handleClose}
        />
      )}

      {selectedArtist && (
        <ArtistDetailModal
          artist={selectedArtist}
          hiddenColumnIds={prefs.hiddenColumnIds}
          onClose={handleCloseDetail}
        />
      )}
    </ArtistsTableContext.Provider>
  )
}

export default ArtistsView
