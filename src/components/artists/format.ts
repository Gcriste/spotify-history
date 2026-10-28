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
