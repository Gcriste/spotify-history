import { EMPTY, stopPropagation } from './shared'
import type { Cell } from './shared'

export const MbidCell = (info: Cell) => {
  const { mbid } = info.row.original
  if (!mbid) return EMPTY

  return (
    <a
      href={`https://musicbrainz.org/artist/${mbid}`}
      target="_blank"
      rel="noreferrer"
      onClick={stopPropagation}
      className="text-xs text-gray-500 underline-offset-2 hover:text-primary hover:underline"
    >
      {mbid.slice(0, 8)}
    </a>
  )
}
