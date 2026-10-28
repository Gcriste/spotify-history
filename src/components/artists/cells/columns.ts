import { createColumnHelper } from '@tanstack/react-table'
import type { ColumnDef } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import {
  ARTIST_COLUMN_CATALOG,
  LOCKED_COLUMN_ID,
  SORTABLE_COLUMN_IDS
} from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'
import type { Cell } from './shared'
import { countCell, defaultCell, ZERO_IS_REAL } from './fallbacks'
import { DurationCell } from './duration'
import { FavoriteCell } from './favorites'
import { GenresCell } from './genres'
import { GlobalRankCell } from './global-rank'
import { ImageCell } from './image'
import { MbidCell } from './mbid'
import { NameCell } from './name'
import { NoteCell } from './notes'
import { PlaysPerListenerCell } from './plays-per-listener'
import { TopCountriesCell } from './top-countries'

const columnHelper = createColumnHelper<ArtistRow>()

const CELL_RENDERERS: Record<string, (info: Cell) => ReactNode> = {
  name: NameCell,
  favorited: FavoriteCell,
  notes: NoteCell,
  imageUrl: ImageCell,
  mbid: MbidCell,
  genres: GenresCell,
  topCountries: TopCountriesCell,
  avgDurationMs: DurationCell,
  playsPerListener: PlaysPerListenerCell,
  globalRank: GlobalRankCell
}

/**
 * Built from the catalog rather than hand-written, so a new column is one
 * entry in one file. Still module scope and still evaluated once, so the
 * identity is as stable as the literal it replaced.
 */
export const COLUMNS = ARTIST_COLUMN_CATALOG.map(entry =>
  columnHelper.accessor(entry.id as keyof ArtistRow, {
    id: entry.id,
    header: entry.label,
    // Columns with no `order by` fragment must not offer a header button, or
    // the arrow would claim an ordering Postgres never applied.
    enableSorting: SORTABLE_COLUMN_IDS.has(entry.id),
    enableHiding: entry.id !== LOCKED_COLUMN_ID,
    // TanStack infers desc-first from `typeof firstValue === 'number'`, so a
    // boolean column would sort ascending first -- the first click on the star
    // header would show everything you have NOT favorited.
    sortDescFirst: entry.id === 'favorited',
    cell:
      CELL_RENDERERS[entry.id] ??
      (ZERO_IS_REAL.has(entry.id) ? countCell : defaultCell)
  })
) as ColumnDef<ArtistRow, unknown>[]
