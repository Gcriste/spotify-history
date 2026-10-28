import type { Cell } from './shared'

export const GlobalRankCell = (info: Cell) => {
  const value = info.row.original.globalRank
  return value === null ? '—' : `#${value.toLocaleString()}`
}
