import { Pills } from './pills'
import type { Cell } from './shared'

export const TopCountriesCell = (info: Cell) => {
  const { topCountries, countries } = info.row.original
  return (
    <Pills values={topCountries} extra={countries - topCountries.length} />
  )
}
