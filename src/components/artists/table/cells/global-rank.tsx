import type { Cell } from './shared'
import { formatMeasure } from '../../format'

export const GlobalRankCell = (info: Cell) =>
  formatMeasure('globalRank', info.row.original.globalRank)
