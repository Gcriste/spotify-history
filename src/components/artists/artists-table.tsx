'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable
} from '@tanstack/react-table'
import type { OnChangeFn, Row, SortingState } from '@tanstack/react-table'
import debounce from 'lodash/debounce'
import { FaColumns, FaSort, FaSortDown, FaSortUp } from 'react-icons/fa'
import { Button, Flex, Modal, Pagination, Text } from '@/components/common'
import { useQueryClient } from '@tanstack/react-query'
import { artistKeys, useArtists } from '@/hooks/use-artists'
import {
  useApplyColumnConfig,
  useColumnConfig,
  useSaveColumnConfig
} from '@/hooks/use-table-preferences'
import { useUser } from '@/hooks/use-user'
import { DEFAULT_LIMIT, DEFAULT_SORT } from '@/lib/artist-query'
import {
  ARTIST_COLUMN_CATALOG,
  DEFAULT_ARTIST_COLUMN_PREFS,
  LOCKED_COLUMN_ID,
  NO_HIDDEN_COLUMN_IDS,
  NUMERIC_COLUMN_IDS,
  SIGNED_IN_ONLY_COLUMN_IDS
} from '@/lib/artist-columns'
import type { ArtistSortField } from '@/lib/artist-query'
import type { ColumnPref } from '@/lib/table-preferences-query'
import type { ArtistRow } from '@/lib/artists'
import ColumnConfigModal from './column-config-modal'
import { ArtistsTableContext } from './context'
import { COLUMNS } from './cells/columns'

const PAGE_SIZE = DEFAULT_LIMIT
const EMPTY_ROWS: ArtistRow[] = []
const DEFAULT_SORTING: SortingState = [{ id: DEFAULT_SORT, desc: true }]
const SKELETON_ROWS = Array.from({ length: PAGE_SIZE }, (_, index) => index)

const SHIMMER =
  'h-4 rounded bg-[linear-gradient(90deg,#f3f4f6_0px,#e5e7eb_300px,#f3f4f6_600px)] bg-[length:1400px_100%] animate-shimmer'

const SEARCH_DEBOUNCE_MS = 300

/**
 * Opaque, not `bg-primary/10`: a translucent sticky cell lets the columns it
 * covers show straight through. violet-50 is what `primary` at 10% renders as
 * over white.
 */
const stickyCellClass = (selected: boolean) =>
  `sticky left-0 z-10 border-r border-gray-200 ${
    selected ? 'bg-violet-50' : 'bg-white group-hover:bg-gray-50'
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
        selected ? 'bg-primary/10' : 'hover:bg-gray-50'
      }`}
    >
      {row.getVisibleCells().map(cell => (
        <td
          key={cell.id}
          className={`border-b border-gray-100 px-3 py-2 text-sm text-gray-600 ${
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
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING)
  const [pageIndex, setPageIndex] = useState(0)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [configOpen, setConfigOpen] = useState(false)
  const [sortNotice, setSortNotice] = useState('')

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

  const prefs = useColumnConfig(ownerKey, 'artists', !sessionLoading)
  const applyColumns = useApplyColumnConfig(ownerKey, 'artists')
  const saveColumns = useSaveColumnConfig(ownerKey, 'artists')

  const hiddenColumnIds = isSignedIn
    ? NO_HIDDEN_COLUMN_IDS
    : SIGNED_IN_ONLY_COLUMN_IDS

  // A failed preference lookup must not replace a working public page.
  const columns = prefs.data?.columns ?? DEFAULT_ARTIST_COLUMN_PREFS

  const columnOrder = useMemo(() => columns.map(pref => pref.id), [columns])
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

  // lodash is already a dependency. Debouncing keeps a fast typist from firing
  // one query per keystroke.
  const commitSearch = useMemo(
    () =>
      debounce((value: string) => {
        setSearch(value)
        setPageIndex(0)
      }, SEARCH_DEBOUNCE_MS),
    []
  )

  useEffect(() => commitSearch.cancel, [commitSearch])

  const handleSearchChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setSearchInput(event.target.value)
      commitSearch(event.target.value)
    },
    [commitSearch]
  )

  // Re-sorting while on page 7 and staying on page 7 shows an arbitrary slice
  // of a now-unrelated ordering, so a sort change goes back to the start.
  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(updater => {
    setSorting(prev =>
      typeof updater === 'function' ? updater(prev) : updater
    )
    setPageIndex(0)
    setSortNotice('')
  }, [])

  const activeSort = sorting[0]
  const sortIsSignedInOnly = SIGNED_IN_ONLY_COLUMN_IDS.has(activeSort?.id ?? '')

  /**
   * Signing out in an open tab leaves the sort pointing at a column with no
   * header. `enableSortingRemoval: false` means nothing on screen can clear
   * it, and the request still carries `sort=favorited`.
   */
  useEffect(() => {
    if (isSignedIn || !sortIsSignedInOnly) return
    setSorting(DEFAULT_SORTING)
    setPageIndex(0)
    setSortNotice('Sorting reset to Plays — favorites need an account.')
  }, [isSignedIn, sortIsSignedInOnly])

  const { data, isLoading, isPlaceholderData, error } = useArtists(
    ownerKey,
    {
      limit: PAGE_SIZE,
      offset: pageIndex * PAGE_SIZE,
      sort: (activeSort?.id as ArtistSortField) ?? DEFAULT_SORT,
      direction: activeSort?.desc ? 'desc' : 'asc',
      search
    },
    !sessionLoading
  )

  const table = useReactTable({
    data: data?.rows ?? EMPTY_ROWS,
    columns: COLUMNS,
    state: { sorting, columnOrder, columnVisibility },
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
    rowCount: data?.total ?? 0,
    getCoreRowModel: getCoreRowModel()
  })

  /**
   * Hiding the sorted column strands the grid: `enableSortingRemoval: false`
   * means no control is left that can clear it, so it would be ordered by an
   * invisible column with no way back.
   */
  const handleColumnsApplied = useCallback(
    (next: ColumnPref[]) => {
      applyColumns(next)

      const activeSortId = sorting[0]?.id
      if (
        activeSortId &&
        !next.some(pref => pref.visible && pref.id === activeSortId)
      ) {
        setSorting(DEFAULT_SORTING)
        setPageIndex(0)
        setSortNotice('Sorting reset to Plays — the column it used was hidden.')
      }
    },
    [applyColumns, sorting]
  )

  const handleSaveColumns = useCallback(
    (next: ColumnPref[]) => saveColumns.mutateAsync(next),
    [saveColumns]
  )

  /**
   * `manualSorting` means an optimistic patch does not reorder, so with
   * `sort=favorited` the page would silently disagree with its own ordering
   * and the offsets would shift. Refetch only on the sort where that matters.
   */
  const sortedByFavorite = activeSort?.id === 'favorited'
  const handleFavoriteSettled = useCallback(() => {
    if (!sortedByFavorite) return
    queryClient.invalidateQueries({ queryKey: artistKeys.owner(ownerKey) })
  }, [ownerKey, queryClient, sortedByFavorite])

  const tableContext = useMemo(
    () => ({ ownerKey, onFavoriteSettled: handleFavoriteSettled }),
    [handleFavoriteSettled, ownerKey]
  )

  const handleOpenConfig = useCallback(() => setConfigOpen(true), [])
  const handleCloseConfig = useCallback(() => {
    setConfigOpen(false)
    saveColumns.reset()
  }, [saveColumns])

  const handleCloseDetail = useCallback(() => setSelectedArtist(null), [])

  const handlePageChange = useCallback((page: number) => {
    setPageIndex(page - 1)
  }, [])

  const visibleColumns = table.getVisibleLeafColumns()
  const total = data?.total ?? 0
  const totalPages = Math.ceil(total / PAGE_SIZE)
  const firstRow = pageIndex * PAGE_SIZE + 1
  const lastRow = Math.min(firstRow + (data?.rows.length ?? 0) - 1, total)

  // The layout is as much a precondition for drawing a row as the data is.
  const showSkeleton = isLoading || sessionLoading || prefs.isPending

  if (error) {
    return <Text variant="error">{error.message}</Text>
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
            className="w-full max-w-sm rounded border-gray-400 text-sm focus:border-primary focus:ring-primary"
          />
          <Button variant="outline" size="small" onClick={handleOpenConfig}>
            <span className="inline-flex items-center gap-2">
              <FaColumns aria-hidden />
              Columns ({visibleColumns.length})
            </span>
          </Button>
        </Flex>

        {sortNotice && (
          <Text variant="caption" size="small">
            {sortNotice}
          </Text>
        )}

        <div className="w-full overflow-x-auto rounded border border-gray-200">
          {/* `role="grid"` rather than the implicit `table`, so the rows may
            carry `aria-selected`. `border-separate` because collapsed borders
            belong to the table, so a sticky cell's border vanishes when it
            detaches. */}
          <table
            role="grid"
            className="w-full border-separate border-spacing-0 text-left"
          >
            <thead className="bg-gray-50">
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map(header => {
                    const sorted = header.column.getIsSorted()
                    const numeric = NUMERIC_COLUMN_IDS.has(header.column.id)
                    const label = flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )

                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className={`whitespace-nowrap border-b border-gray-200 bg-gray-50 px-3 py-2 ${
                          numeric ? 'text-right' : 'text-left'
                        } ${
                          header.column.id === LOCKED_COLUMN_ID
                            ? 'sticky left-0 z-20 border-r border-gray-200'
                            : ''
                        }`}
                      >
                        {header.column.getCanSort() ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            aria-label={`Sort by ${header.column.id}`}
                            className={`inline-flex items-center gap-1 text-sm font-semibold text-gray-700 hover:text-primary ${
                              numeric ? 'flex-row-reverse' : ''
                            }`}
                          >
                            {label}
                            {sorted === 'asc' && <FaSortUp aria-hidden />}
                            {sorted === 'desc' && <FaSortDown aria-hidden />}
                            {!sorted && (
                              <FaSort aria-hidden className="opacity-40" />
                            )}
                          </button>
                        ) : (
                          <span className="text-sm font-semibold text-gray-700">
                            {label}
                          </span>
                        )}
                      </th>
                    )
                  })}
                </tr>
              ))}
            </thead>

            <tbody
              className={
                isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
              }
            >
              {showSkeleton &&
                SKELETON_ROWS.map(index => (
                  <tr key={index}>
                    {visibleColumns.map(column => (
                      <td
                        key={column.id}
                        className="border-b border-gray-100 px-3 py-2"
                      >
                        <div className={SHIMMER} />
                      </td>
                    ))}
                  </tr>
                ))}

              {!showSkeleton && total === 0 && (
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

        {totalPages > 0 && (
          <Flex direction="col" align="center" gap="gap-2" className="w-full">
            <Pagination
              currentPage={pageIndex + 1}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
            <Text variant="caption" size="small">
              Showing {firstRow.toLocaleString()}&ndash;
              {lastRow.toLocaleString()} of {total.toLocaleString()} artists
            </Text>
          </Flex>
        )}
      </Flex>

      {configOpen && (
        <ColumnConfigModal
          columns={columns}
          canSave={prefs.data?.canSave ?? false}
          saving={saveColumns.isPending}
          error={saveColumns.error?.message}
          hiddenColumnIds={hiddenColumnIds}
          onApply={handleColumnsApplied}
          onSave={handleSaveColumns}
          onClose={handleCloseConfig}
        />
      )}

      {selectedArtist && (
        <Modal open onClose={handleCloseDetail}>
          <Modal.Title>{selectedArtist.name}</Modal.Title>
          <Modal.Body>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {ARTIST_COLUMN_CATALOG.filter(
                entry => !hiddenColumnIds.has(entry.id)
              ).map(entry => {
                const value = selectedArtist[entry.id as keyof ArtistRow]
                const text = Array.isArray(value)
                  ? value.join(', ')
                  : typeof value === 'boolean'
                    ? value
                      ? 'Yes'
                      : 'No'
                    : value === null || value === ''
                      ? '—'
                      : String(value)

                return (
                  <div key={entry.id} className="contents">
                    <dt className="text-gray-500">{entry.label}</dt>
                    <dd className="truncate text-gray-800">{text}</dd>
                  </div>
                )
              })}
            </dl>
          </Modal.Body>
        </Modal>
      )}
    </ArtistsTableContext.Provider>
  )
}

export default ArtistsTable
