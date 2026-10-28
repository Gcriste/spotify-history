import type { ArtistRow } from '@/lib/artists'
import type { CellContext } from '@tanstack/react-table'

export type Cell = CellContext<ArtistRow, unknown>

export const EMPTY = <span className="text-gray-300">—</span>

export const stopPropagation = (event: React.MouseEvent) =>
  event.stopPropagation()

/**
 * The row reads Enter and Space and calls `preventDefault`, so an unstopped
 * keydown from a cell control does two wrong things at once: it opens the
 * detail modal, and it swallows the keystroke -- a textarea you cannot type a
 * space into, and a button that will not activate from the keyboard.
 */
export const stopKeyPropagation = (event: React.KeyboardEvent) =>
  event.stopPropagation()
