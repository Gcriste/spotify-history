import type { Cell } from './shared'

/**
 * Most columns are sparse -- artwork and top album reach 3% of rows, the global
 * metrics 10%. An em-dash says "not measured"; a zero would claim nobody
 * listened.
 */
const formatNumber = (value: number | null) =>
  value === null ? '—' : value.toLocaleString()

/**
 * A measured zero, not a missing figure: every artist was checked against all
 * 54 country charts. Greyed rather than em-dashed so it stays distinguishable
 * from the nulls, which matters because 8,170 rows show it.
 */
export const countCell = (info: Cell) => {
  const value = info.getValue() as number
  return value === 0 ? (
    <span className="text-gray-400">0</span>
  ) : (
    value.toLocaleString()
  )
}

export const ZERO_IS_REAL = new Set([
  'countries',
  'genreCount',
  'trackCount',
  'albumCount',
  'chartEntries',
  'artistAppearances',
  'trackAppearances'
])

export const defaultCell = (info: Cell) => {
  const value = info.getValue()
  if (value === null || value === undefined) return '—'
  if (typeof value === 'number') return formatNumber(value)
  return String(value)
}
