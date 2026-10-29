import type { Cell } from './shared'
import { formatMeasure } from '../../formatters'

export const GlobalRankCell = (info: Cell) =>
  formatMeasure('globalRank', info.row.original.globalRank)
