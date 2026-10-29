import type { Cell } from './shared'
import { formatMeasure } from '../../formatters'

export const DurationCell = (info: Cell) =>
  formatMeasure('avgDurationMs', info.row.original.avgDurationMs)
