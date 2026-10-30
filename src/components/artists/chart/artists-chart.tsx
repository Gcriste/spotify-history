'use client'

import { useCallback, useMemo } from 'react'
import { Text } from '@/components/common'
import { ARTIST_COLUMN_LABELS } from '@/lib/artist-columns'
import type { ArtistPage, ArtistRow } from '@/lib/artists'
import { formatMeasure } from '../formatters'
import type { ChartMeasure } from './use-chart-measure'
import type { OnChangeFn, SortingState } from '@tanstack/react-table'
import { FaSortDown, FaSortUp } from 'react-icons/fa'

/** Rank, artist, bar track, value. Shared by the header and every row. */
const ROW_GRID =
  'grid w-full grid-cols-[2.75rem_minmax(0,11rem)_1fr_6rem] items-center gap-3'

type CaptionProps = Pick<ArtistBarProps, 'max'> &
  Pick<ArtistsChartProps, 'page' | 'measure'>

const Caption = ({ max, measure, page }: CaptionProps) => {
  const orderedBy = ARTIST_COLUMN_LABELS.get(page.sort)
  const scale =
    max > 0
      ? `bars scaled to this page's largest, ${formatMeasure(measure.id, max)}.`
      : `no ${measure.label.toLowerCase()} values on this page.`

  const caption =
    orderedBy === measure.label
      ? `${measure.label}, ${
          page.direction === 'desc' ? 'highest' : 'lowest'
        } first — ${scale}`
      : `Ordered by ${orderedBy}. Bars show ${measure.label}, ${scale}`

  return (
    page.total > 0 && (
      <Text variant="caption" size="small">
        {caption}
      </Text>
    )
  )
}

type ArtistBarProps = {
  artist: ArtistRow
  rank: number
  measureId: string
  value: number | null
  max: number
  selected: boolean
  onSelect: (artist: ArtistRow) => void
}

const ArtistBar = ({
  artist,
  rank,
  measureId,
  value,
  max,
  selected,
  onSelect
}: ArtistBarProps) => {
  const handleSelect = useCallback(() => onSelect(artist), [artist, onSelect])

  const fill = useMemo(
    () => ({
      width: value && max > 0 ? `${Math.max((value / max) * 100, 0.5)}%` : '0%'
    }),
    [max, value]
  )

  return (
    <button
      type="button"
      onClick={handleSelect}
      aria-pressed={selected}
      className={`${ROW_GRID} border-b border-border-subtle px-3 py-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
        selected ? 'bg-surface-selected' : 'hover:bg-surface-hover'
      }`}
    >
      <span className="text-sm tabular-nums text-faint">{rank}</span>
      <span
        className="truncate text-sm font-medium text-foreground"
        title={artist.name}
      >
        {artist.name}
      </span>
      {/* The track is decoration -- the figure beside it is the value a screen
        reader should read, so the geometry is hidden rather than announced. */}
      <span aria-hidden className="h-2 rounded-full bg-surface-hover">
        <span
          style={fill}
          className="block h-2 rounded-full bg-primary transition-[width] duration-200"
        />
      </span>
      <span
        className={`text-right text-sm tabular-nums ${
          value ? 'text-body' : 'text-faint'
        }`}
      >
        {formatMeasure(measureId, value)}
      </span>
    </button>
  )
}

type ArtistsChartProps = {
  page: ArtistPage
  measure: ChartMeasure
  isPlaceholderData: boolean
  selectedArtistId: string | undefined
  onSelect: (artist: ArtistRow) => void
  sorting: SortingState
  onSortingChange: OnChangeFn<SortingState>
}

const ArtistsChart = ({
  page,
  measure,
  isPlaceholderData,
  selectedArtistId,
  onSelect,
  sorting,
  onSortingChange
}: ArtistsChartProps) => {
  const max = useMemo(() => {
    if (!measure) return 0
    let highest = 0
    for (const row of page.rows) {
      const value = row[measure.id as keyof ArtistRow]
      if (typeof value === 'number' && value > highest) highest = value
    }
    return highest
  }, [measure, page.rows])

  const handleSorting = useCallback(() => {
    onSortingChange([{ desc: !sorting[0].desc, id: sorting[0].id }])
  }, [onSortingChange, sorting])

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="w-full rounded border border-border bg-surface">
        <div
          className={`${ROW_GRID} border-b border-border bg-surface-hover px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted`}
        >
          <span>#</span>
          <span>Artist</span>
          <span />
          <span
            onClick={handleSorting}
            className="text-right hover:cursor-pointer flex justify-end"
          >
            <div className="flex items-center gap-2">
              {measure.label}
              {!sorting[0].desc && <FaSortUp aria-hidden />}
              {sorting[0].desc && <FaSortDown aria-hidden />}
            </div>
          </span>
        </div>

        <div
          className={
            isPlaceholderData ? 'opacity-60 transition-opacity' : undefined
          }
        >
          {page.total === 0 && (
            <div className="px-3 py-6 text-center">
              <Text variant="caption">
                {page.search
                  ? `No artists match "${page.search}".`
                  : 'No artists found.'}
              </Text>
            </div>
          )}

          {page.rows.map((row, index) => {
            const value = row[measure.id as keyof ArtistRow]
            return (
              <ArtistBar
                key={row.artistId}
                artist={row}
                rank={page.offset + index + 1}
                measureId={measure.id}
                value={typeof value === 'number' ? value : null}
                max={max}
                selected={row.artistId === selectedArtistId}
                onSelect={onSelect}
              />
            )
          })}
        </div>
      </div>

      <Caption max={max} measure={measure} page={page} />
    </div>
  )
}

export default ArtistsChart
