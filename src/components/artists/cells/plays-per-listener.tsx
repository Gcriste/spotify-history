import type { Cell } from './shared'

export const PlaysPerListenerCell = (info: Cell) => {
  const value = info.row.original.playsPerListener
  return value === null ? '—' : value.toFixed(1)
}
