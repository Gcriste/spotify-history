import type { Cell } from './shared'
import { stopPropagation } from './shared'

export const NameCell = (info: Cell) => {
  const { url, name } = info.row.original
  if (!url) return name

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      onClick={stopPropagation}
      className="font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
    >
      {name}
    </a>
  )
}
