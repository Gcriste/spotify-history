'use client'

import { useCallback, useState } from 'react'
import { FaChartBar, FaColumns, FaTable } from 'react-icons/fa'
import {
  Button,
  Dropdown,
  Flex,
  Pagination,
  Text,
  ToggleGroup
} from '@/components/common'
import { useArtists } from '@/hooks/use-artists'
import { useUser } from '@/hooks/use-user'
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

  const { isLoading: sessionLoading } = useUser()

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
    visibleColumnIds: prefs.visibleColumnIds,
    sortId: query.sort,
    onSortingChange: handleSortingChange
  })

  const handleCloseDetail = useCallback(() => setSelectedArtist(null), [])

  const handleChartSelect = useCallback(
    (artist: ArtistRow) => setSelectedArtist(artist),
    []
  )

  if (error && !page) {
    return <Text variant="error">{error.message}</Text>
  }

  if (isLoading || sessionLoading || prefs.isPending || !page) {
    return <Skeleton className="h-[60vh]" />
  }

  return (
    <>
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
            {mode === 'Chart' && measures.length > 0 && (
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
            measures={measures}
            isPlaceholderData={isPlaceholderData}
            selectedArtistId={selectedArtist?.artistId}
            onSelect={handleChartSelect}
            onConfigureColumns={prefs.handleOpen}
          />
        )}

        {page.total > 0 && (
          <Flex direction="col" align="center" gap="gap-2" className="w-full">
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
    </>
  )
}

export default ArtistsView
