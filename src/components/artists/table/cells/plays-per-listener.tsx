import type { Cell } from './shared'
import { formatMeasure } from '../../format'

export const PlaysPerListenerCell = (info: Cell) =>
  formatMeasure('playsPerListener', info.row.original.playsPerListener)
