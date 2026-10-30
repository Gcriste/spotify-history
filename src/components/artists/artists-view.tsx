'use client'

import { useCallback, useState } from 'react'
import { FaChartBar, FaColumns, FaTable } from 'react-icons/fa'
import {
  Button,
  Dropdown,
  Pagination,
  Text,
  ToggleGroup
} from '@/components/common'
import { useArtists } from '@/hooks/use-artists'
import type { ArtistRow } from '@/lib/artists'
import ArtistsChart from './chart/artists-chart'
import ArtistsTable from './table/artists-table'
import ColumnConfigModal from './column-config-modal'
import { ArtistDetailModal } from './detail-modal'
import { useArtistColumnPrefs } from './use-artist-column-prefs'
import { MODES, useArtistQueryState } from './use-artist-query-state'
import type { Mode } from './use-artist-query-state'
import { useChartMeasure } from './chart/use-chart-measure'
import type { ChartMeasure } from './chart/use-chart-measure'
import Skeleton from '../common/skeleton'

const modeToConfig = (mode: Mode) => ({
  id: mode,
  jsx: (
    <span className="inline-flex items-center gap-2">
      {mode === 'Table' ? <FaTable aria-hidden /> : <FaChartBar aria-hidden />}
      {mode}
    </span>
  )
})

const measureToConfig = (measure: ChartMeasure) => ({
  id: measure.id,
  text: measure.label
})

const ArtistsView = () => {
  const [selectedArtist, setSelectedArtist] = useState<ArtistRow | null>(null)

  const {
    query,
    sorting,
    searchInput,
    sortNotice,
    mode,
    handleSearchChange,
    handleSortingChange,
    handlePageChange,
    handlePageSizeChange,
    handleModeChange,
    resetSort
  } = useArtistQueryState()

  const prefs = useArtistColumnPrefs({
    sortId: query.sort,
    onSortedColumnHidden: resetSort
  })

  const { data: page, isLoading, isPlaceholderData, error } = useArtists(query)

  const { measures, measure, handleMeasureChange } = useChartMeasure({
    sortId: query.sort,
    onSortingChange: handleSortingChange
  })

  const handleCloseDetail = useCallback(() => setSelectedArtist(null), [])

  if (error && !page) {
    return <Text variant="error">{error.message}</Text>
  }

  if (isLoading || prefs.isPending || !page) {
    return <Skeleton className="h-[60vh]" />
  }

  return (
    <>
      <div className="flex w-full flex-col items-start gap-4">
        <div className="flex flex-col sm:flex-row w-full items-center justify-between gap-4">
          <input
            type="search"
            value={searchInput}
            onChange={handleSearchChange}
            placeholder="Search artists..."
            aria-label="Search artists"
            className="w-full max-w-sm rounded border-border-strong text-sm focus:border-primary focus:ring-primary"
          />
          <div className="flex w-full max-w-sm items-center gap-2 sm:w-auto sm:max-w-none">
            {mode === 'Chart' && measures.length > 0 && (
              <Dropdown
                options={measures}
                value={measure}
                onChange={handleMeasureChange}
                optionToConfig={measureToConfig}
                size="small"
                ariaLabel="Chart measure"
                className="flex-1 sm:w-40 sm:flex-none"
              />
            )}

            {mode === 'Table' && (
              <Button
                variant="outline"
                size="small"
                onClick={prefs.handleOpen}
                className="flex-1 sm:flex-none"
              >
                <span className="inline-flex items-center justify-center gap-2">
                  <FaColumns aria-hidden />
                  Edit Columns ({prefs.visibleColumnIds.length})
                </span>
              </Button>
            )}

            <ToggleGroup
              options={MODES}
              value={mode}
              onChange={handleModeChange}
              optionToConfig={modeToConfig}
              size="small"
              fullWidth
              ariaLabel="Artists view"
              className="flex-1 sm:w-auto sm:flex-none"
            />
          </div>
        </div>

        {sortNotice && (
          <Text variant="caption" size="small">
            {sortNotice}
          </Text>
        )}

        {mode === 'Table' ? (
          <ArtistsTable
            page={page}
            sorting={sorting}
            columnOrder={prefs.visibleColumnIds}
            columnVisibility={prefs.columnVisibility}
            isPlaceholderData={isPlaceholderData}
            selectedArtistId={selectedArtist?.artistId}
            onSortingChange={handleSortingChange}
            onSelect={setSelectedArtist}
          />
        ) : (
          <ArtistsChart
            page={page}
            measure={measure}
            isPlaceholderData={isPlaceholderData}
            selectedArtistId={selectedArtist?.artistId}
            onSelect={setSelectedArtist}
            sorting={sorting}
            onSortingChange={handleSortingChange}
          />
        )}

        {page.total > 0 && (
          <div className="flex w-full flex-col items-center gap-2">
            <Pagination
              currentPage={query.offset / query.limit + 1}
              totalPages={Math.ceil(page.total / page.limit)}
              onPageChange={handlePageChange}
              pageSize={query.limit}
              onPageSizeChange={handlePageSizeChange}
            />
            <Text variant="caption" size="small">
              Showing {(page.offset + 1).toLocaleString()}&ndash;
              {(page.offset + page.rows.length).toLocaleString()} of{' '}
              {page.total.toLocaleString()} artists
            </Text>
          </div>
        )}
      </div>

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
    </>
  )
}

export default ArtistsView
