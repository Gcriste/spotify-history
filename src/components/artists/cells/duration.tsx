import type { Cell } from './shared'

const formatDuration = (ms: number | null) => {
  if (ms === null) return '—'
  const total = Math.round(ms / 1000)
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export const DurationCell = (info: Cell) =>
  formatDuration(info.row.original.avgDurationMs)
