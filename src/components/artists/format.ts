/**
 * Most columns are sparse -- artwork and top album reach 3% of rows, the global
 * metrics 10%. An em-dash says "not measured"; a zero would claim nobody
 * listened.
 */
export const formatValue = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '—'
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return value.toLocaleString()
  return String(value)
}

const MEASURE_FORMATTERS: Record<string, (value: number) => string> = {
  avgDurationMs: ms => {
    const total = Math.round(ms / 1000)
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
  },
  playsPerListener: value => value.toFixed(1),
  globalRank: value => `#${value.toLocaleString()}`
}

/**
 * Column-aware sibling of `formatValue`, so a bar and its cell read alike.
 * Without it the chart would render an average length as "210,000" against the
 * grid's "3:30".
 */
export const formatMeasure = (columnId: string, value: unknown) =>
  typeof value !== 'number'
    ? '—'
    : (MEASURE_FORMATTERS[columnId]?.(value) ?? value.toLocaleString())
