'use client'

import { Text } from '@/components/common'
import { useHighlights } from '@/hooks/use-highlights'
import type { Highlight } from '@/hooks/use-highlights'

const COMPACT = new Intl.NumberFormat(undefined, {
  notation: 'compact',
  maximumFractionDigits: 1
})

/** 9,329,085 -> "9.3M". Only ever rendered client-side, after the fetch. */
const formatCompact = (value: number): string => COMPACT.format(value)

const TILE_CLASS =
  'flex h-full flex-col rounded border border-border bg-surface p-4'

const SKELETONS = [0, 1, 2, 3, 4]

const HighlightTile = ({ highlight }: { highlight: Highlight }) => (
  <div className={TILE_CLASS}>
    <p className="text-xs uppercase tracking-wide text-muted">
      {highlight.label}
    </p>
    <p className="mt-2 truncate text-2xl font-bold text-foreground">
      {highlight.subject}
    </p>

    {/* Only the track tile carries two names: the title is what is ranked,
      so the artist sits underneath it. */}
    {highlight.detail && (
      <p className="truncate text-sm text-muted">{highlight.detail}</p>
    )}

    <p
      className="mt-auto pt-2 text-sm tabular-nums text-primary"
      title={highlight.value.toLocaleString()}
    >
      {formatCompact(highlight.value)} {highlight.unit}
    </p>
  </div>
)

/** Tile-shaped, so the row does not change height when the data lands. */
const SkeletonTile = () => (
  <div className={TILE_CLASS}>
    <div
      className={`mt-2 h-24 w-full rounded bg-[linear-gradient(90deg,#27272a_0px,#3f3f46_300px,#27272a_600px)] bg-[length:1400px_100%] animate-shimmer`}
    />
  </div>
)

const HeroStats = () => {
  const { data, isLoading, error } = useHighlights()

  if (error) {
    return <Text variant="error">{error.message}</Text>
  }

  return (
    <section
      aria-label="Chart highlights"
      className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5"
    >
      {isLoading
        ? SKELETONS.map(index => <SkeletonTile key={index} />)
        : data?.highlights.map(highlight => (
            <HighlightTile key={highlight.kind} highlight={highlight} />
          ))}
    </section>
  )
}

export default HeroStats
