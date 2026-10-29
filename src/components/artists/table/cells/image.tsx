import { EMPTY } from './shared'
import type { Cell } from './shared'

export const ImageCell = (info: Cell) => {
  const { imageUrl, name } = info.row.original
  if (!imageUrl) return EMPTY

  return (
    // Remote Last.fm host, one 8px thumbnail per row: next/image would need
    // a remotePatterns entry and an optimiser round trip to save nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imageUrl}
      alt=""
      aria-hidden
      loading="lazy"
      title={name}
      className="h-8 w-8 rounded object-cover"
    />
  )
}
