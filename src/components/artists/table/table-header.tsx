import { flexRender } from '@tanstack/react-table'
import type { Table } from '@tanstack/react-table'
import { FaSort, FaSortDown, FaSortUp } from 'react-icons/fa'
import { LOCKED_COLUMN_ID, NUMERIC_COLUMN_IDS } from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'

export const ArtistTableHeader = ({ table }: { table: Table<ArtistRow> }) => (
  <thead className="bg-surface-hover">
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
              className={`whitespace-nowrap border-b border-border bg-surface-hover px-3 py-2 ${
                numeric ? 'text-right' : 'text-left'
              } ${
                header.column.id === LOCKED_COLUMN_ID
                  ? 'sticky left-0 z-20 border-r border-border'
                  : ''
              }`}
            >
              {header.column.getCanSort() ? (
                <button
                  type="button"
                  onClick={header.column.getToggleSortingHandler()}
                  aria-label={`Sort by ${header.column.id}`}
                  className={`inline-flex items-center gap-1 text-sm font-semibold text-foreground hover:text-primary ${
                    numeric ? 'flex-row-reverse' : ''
                  }`}
                >
                  {label}
                  {sorted === 'asc' && <FaSortUp aria-hidden />}
                  {sorted === 'desc' && <FaSortDown aria-hidden />}
                  {!sorted && <FaSort aria-hidden className="opacity-40" />}
                </button>
              ) : (
                <span className="text-sm font-semibold text-foreground">
                  {label}
                </span>
              )}
            </th>
          )
        })}
      </tr>
    ))}
  </thead>
)
