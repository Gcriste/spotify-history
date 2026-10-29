'use client'

import { useCallback } from 'react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable
} from '@tanstack/react-table'
import type { OnChangeFn, Row, SortingState } from '@tanstack/react-table'
import { Text } from '@/components/common'
import { LOCKED_COLUMN_ID, NUMERIC_COLUMN_IDS } from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'
import { COLUMNS } from './cells/columns'
import { SHIMMER_CLASS } from '../skeleton'
import { ArtistTableHeader } from './table-header'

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

type ArtistsTableProps = {
  rows: ArtistRow[]
  sorting: SortingState
  columnOrder: string[]
  columnVisibility: Record<string, boolean>
  total: number
  search: string
  skeletonRows: number[]
  showSkeleton: boolean
  isPlaceholderData: boolean
  selectedArtistId: string | undefined
  onSortingChange: OnChangeFn<SortingState>
  onSelect: (artist: ArtistRow | null) => void
}

const ArtistsTable = ({
  rows,
  sorting,
  columnOrder,
  columnVisibility,
  total,
  search,
  skeletonRows,
  showSkeleton,
  isPlaceholderData,
  selectedArtistId,
  onSortingChange,
  onSelect
}: ArtistsTableProps) => {
  const table = useReactTable({
    data: rows,
    columns: COLUMNS,
    state: { sorting, columnOrder, columnVisibility },
    onSortingChange,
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
    rowCount: total,
    getCoreRowModel: getCoreRowModel()
  })

  // The renderer asking itself how many `<th>`s it emitted. Routing this
  // through a prop would add a way for the two to disagree and ragged the table.
  const visibleColumns = table.getVisibleLeafColumns()

  return (
    // The sticky first column paints `bg-surface`, so the rows it sits over
    // have to share that ground rather than the page's.
    <div className="w-full overflow-x-auto rounded border border-border bg-surface">
      {/* `role="grid"` rather than the implicit `table`, so the rows may carry
        `aria-selected`. `border-separate` because collapsed borders belong to
        the table, so a sticky cell's border vanishes when it detaches. */}
      <table
        role="grid"
        className="w-full border-separate border-spacing-0 text-left"
      >
        <ArtistTableHeader table={table} />

        <tbody
          className={
            isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
          }
        >
          {showSkeleton &&
            skeletonRows.map(index => (
              <tr key={index}>
                {visibleColumns.map(column => (
                  <td
                    key={column.id}
                    className="border-b border-border-subtle px-3 py-2"
                  >
                    <div className={SHIMMER_CLASS} />
                  </td>
                ))}
              </tr>
            ))}

          {!showSkeleton && total === 0 && (
            <tr>
              {/* `colSpan={0}` means "to the end of the column group" in HTML,
                which renders a zero-width cell. */}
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
                  selected={row.original.artistId === selectedArtistId}
                  onSelect={onSelect}
                />
              ))}
        </tbody>
      </table>
    </div>
  )
}

export default ArtistsTable
