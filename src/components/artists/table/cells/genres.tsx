import { Pills } from './pills'
import type { Cell } from './shared'

export const GenresCell = (info: Cell) => {
  const { genres, genreCount } = info.row.original
  return <Pills values={genres} extra={genreCount - genres.length} />
}
