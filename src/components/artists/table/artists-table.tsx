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
import type { ArtistPage, ArtistRow } from '@/lib/artists'
import { COLUMNS } from './cells/columns'
import { ArtistTableHeader } from './table-header'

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
            cell.column.id === LOCKED_COLUMN_ID
              ? `sticky left-0 z-10 border-r border-border ${
                  selected
                    ? 'bg-surface-selected'
                    : 'bg-surface group-hover:bg-surface-hover'
                }`
              : ''
          }`}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
    </tr>
  )
}

type ArtistsTableProps = {
  page: ArtistPage
  sorting: SortingState
  columnOrder: string[]
  columnVisibility: Record<string, boolean>
  isPlaceholderData: boolean
  selectedArtistId: string | undefined
  onSortingChange: OnChangeFn<SortingState>
  onSelect: (artist: ArtistRow | null) => void
}

const ArtistsTable = ({
  page,
  sorting,
  columnOrder,
  columnVisibility,
  isPlaceholderData,
  selectedArtistId,
  onSortingChange,
  onSelect
}: ArtistsTableProps) => {
  const table = useReactTable({
    data: page.rows,
    columns: COLUMNS,
    state: { sorting, columnOrder, columnVisibility },
    onSortingChange,
    getRowId: row => row.artistId,
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    enableSortingRemoval: false,
    rowCount: page.total,
    getCoreRowModel: getCoreRowModel()
  })

  const visibleColumns = table.getVisibleLeafColumns()

  return (
    <div className="w-full overflow-x-auto rounded border border-border bg-surface">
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
          {page.total === 0 && (
            <tr>
              <td
                colSpan={visibleColumns.length || 1}
                className="px-3 py-6 text-center"
              >
                <Text variant="caption">
                  {page.search
                    ? `No artists match "${page.search}".`
                    : 'No artists found.'}
                </Text>
              </td>
            </tr>
          )}

          {table.getRowModel().rows.map(row => (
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
