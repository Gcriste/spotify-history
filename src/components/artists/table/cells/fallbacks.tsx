import type { Cell } from './shared'
import { formatValue } from '../../formatters'

/**
 * A measured zero, not a missing figure: every artist was checked against all
 * 54 country charts. Greyed rather than em-dashed so it stays distinguishable
 * from the nulls, which matters because 8,170 rows show it.
 */
export const countCell = (info: Cell) => {
  const value = info.getValue() as number
  return value === 0 ? (
    <span className="text-faint">0</span>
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

export const defaultCell = (info: Cell) => formatValue(info.getValue())
