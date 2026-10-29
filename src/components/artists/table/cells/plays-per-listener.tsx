import type { Cell } from './shared'
import { formatMeasure } from '../../formatters'

export const PlaysPerListenerCell = (info: Cell) =>
  formatMeasure('playsPerListener', info.row.original.playsPerListener)
