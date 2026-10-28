'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable
} from '@tanstack/react-table'
import type { Row } from '@tanstack/react-table'
import { FaColumns } from 'react-icons/fa'
import { Button, Flex, Pagination, Text } from '@/components/common'
import { useQueryClient } from '@tanstack/react-query'
import { artistKeys } from '@/hooks/use-artists'
import { useUser } from '@/hooks/use-user'
import { DEFAULT_LIMIT } from '@/lib/artist-query'
import { LOCKED_COLUMN_ID, NUMERIC_COLUMN_IDS } from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'
import ColumnConfigModal from './column-config-modal'
import { ArtistsTableContext } from './context'
import { COLUMNS } from './cells/columns'
import { ArtistDetailModal } from './detail-modal'
import { ArtistTableHeader } from './table-header'
import { useArtistColumnPrefs } from './use-artist-column-prefs'
import { useArtistPage } from './use-artist-page'
import { useArtistQueryState } from './use-artist-query-state'

const PAGE_SIZE = DEFAULT_LIMIT
const SKELETON_ROWS = Array.from({ length: PAGE_SIZE }, (_, index) => index)

/**
 * Opaque, not `bg-primary/10`: a translucent sticky cell lets the columns it
 * covers show straight through. `surface-selected` is what `primary` at 10%
 * renders as over `surface`.
 */
const stickyCellClass = (selected: boolean) =>
  `sticky left-0 z-10 border-r border-border ${
    selected ? 'bg-surface-selected' : 'bg-surface group-hover:bg-surface-hover'
  }`

type ArtistTableRowProps = {
  row: Row<ArtistRow>
  selected: boolean
  onSelect: (artist: ArtistRow | null) => void
}

/**
 * Its own component so the click and key handlers aren't rebuilt inline in the
 * parent's JSX on every render, which is what `react-perf` flags. `memo` would
 * be pointless -- `row` is a fresh object each render and would never hit.
 */
const ArtistTableRow = ({ row, selected, onSelect }: ArtistTableRowProps) => {
  const handleSelect = useCallback(
    () => onSelect(selected ? null : row.original),
    [onSelect, row.original, selected]
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTableRowElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault() // Space would otherwise scroll the page
        handleSelect()
      }
    },
    [handleSelect]
  )

  return (
    <tr
      tabIndex={0}
      aria-selected={selected}
      onClick={handleSelect}
      onKeyDown={handleKeyDown}
      className={`group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
        selected ? 'bg-primary/10' : 'hover:bg-surface-hover'
      }`}
    >
      {row.getVisibleCells().map(cell => (
        <td
          key={cell.id}
          className={`border-b border-border-subtle px-3 py-2 text-sm text-body ${
            NUMERIC_COLUMN_IDS.has(cell.column.id)
              ? 'text-right tabular-nums'
              : ''
          } ${
            cell.column.id === LOCKED_COLUMN_ID ? stickyCellClass(selected) : ''
          }`}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
    </tr>
  )
}

const ArtistsTable = () => {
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
    handleSearchChange,
    handleSortingChange,
    handlePageChange,
    handlePageSizeChange,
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

  const table = useReactTable({
    data: page.rows,
    columns: COLUMNS,
    state: {
      sorting,
      columnOrder: prefs.columnOrder,
      columnVisibility: prefs.columnVisibility
    },
    onSortingChange: handleSortingChange,
    // The default row id is a positional index that resets every page, so row
    // 3 of page 1 and row 3 of page 2 would share a React key.
    getRowId: row => row.artistId,
    // The grid holds one page; Postgres does the sorting, filtering and
    // paging. Without these it would rank 50 rows and present that as the
    // top of 10,012.
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    // A third click would otherwise clear sorting entirely, snapping the grid
    // back to the server default with no header indicator explaining why.
    enableSortingRemoval: false,
    rowCount: page.total,
    getCoreRowModel: getCoreRowModel()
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

  const visibleColumns = table.getVisibleLeafColumns()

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
          <Button variant="outline" size="small" onClick={prefs.handleOpen}>
            <span className="inline-flex items-center gap-2">
              <FaColumns aria-hidden />
              Edit Columns ({visibleColumns.length})
            </span>
          </Button>
        </Flex>

        {sortNotice && (
          <Text variant="caption" size="small">
            {sortNotice}
          </Text>
        )}

        {/* The sticky first column paints `bg-surface`, so the rows it sits
          over have to share that ground rather than the page's. */}
        <div className="w-full overflow-x-auto rounded border border-border bg-surface">
          {/* `role="grid"` rather than the implicit `table`, so the rows may
            carry `aria-selected`. `border-separate` because collapsed borders
            belong to the table, so a sticky cell's border vanishes when it
            detaches. */}
          <table
            role="grid"
            className="w-full border-separate border-spacing-0 text-left"
          >
            <ArtistTableHeader table={table} />

            <tbody
              className={
                page.isPlaceholderData
                  ? 'opacity-60 transition-opacity'
                  : undefined
              }
            >
              {showSkeleton &&
                SKELETON_ROWS.map(index => (
                  <tr key={index}>
                    {visibleColumns.map(column => (
                      <td
                        key={column.id}
                        className="border-b border-border-subtle px-3 py-2"
                      >
                        <div className="h-4 rounded bg-[linear-gradient(90deg,#27272a_0px,#3f3f46_300px,#27272a_600px)] bg-[length:1400px_100%] animate-shimmer" />
                      </td>
                    ))}
                  </tr>
                ))}

              {!showSkeleton && page.total === 0 && (
                <tr>
                  {/* `colSpan={0}` means "to the end of the column group" in
                    HTML, which renders a zero-width cell. */}
                  <td
                    colSpan={visibleColumns.length || 1}
                    className="px-3 py-6 text-center"
                  >
                    <Text variant="caption">
                      {search
                        ? `No artists match "${search}".`
                        : 'No artists found.'}
                    </Text>
                  </td>
                </tr>
              )}

              {!showSkeleton &&
                table
                  .getRowModel()
                  .rows.map(row => (
                    <ArtistTableRow
                      key={row.id}
                      row={row}
                      selected={
                        row.original.artistId === selectedArtist?.artistId
                      }
                      onSelect={setSelectedArtist}
                    />
                  ))}
            </tbody>
          </table>
        </div>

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

export default ArtistsTable
