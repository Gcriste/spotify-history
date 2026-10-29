import { useCallback, useMemo } from 'react'
import type { OnChangeFn, SortingState } from '@tanstack/react-table'
import {
  ARTIST_COLUMN_LABELS,
  NUMERIC_COLUMN_IDS,
  SORTABLE_COLUMN_IDS
} from '@/lib/artist-columns'

export type ChartMeasure = { id: string; label: string }

/**
 * Lower is better, so descending would open the chart on the worst artists in
 * the set -- "Global #" would lead with rank 10,012.
 */
const RANK_COLUMN_IDS = new Set([
  'globalRank',
  'bestGenreRank',
  'bestCountryRank'
])

type Options = {
  visibleColumnIds: string[]
  activeSortId: string | undefined
  onSortingChange: OnChangeFn<SortingState>
}

/**
 * The charted measure is derived, not stored: it is the sorted column when that
 * column is numeric and on screen, and the leftmost visible numeric column
 * otherwise. Picking one therefore re-sorts rather than recording a choice,
 * which is what keeps the bar lengths and the row order from drifting apart --
 * a bar chart ordered by one column and drawn from another reads as noise.
 */
export const useChartMeasure = ({
  visibleColumnIds,
  activeSortId,
  onSortingChange
}: Options) => {
  /**
   * Sortable as well as numeric. Every numeric catalog column is sortable
   * today, but one that was not would make the picker dispatch a `sort` the
   * route silently falls back on -- the hazard `cells/columns.ts` guards the
   * header buttons against.
   */
  const measures = useMemo(
    () =>
      visibleColumnIds
        .filter(id => NUMERIC_COLUMN_IDS.has(id) && SORTABLE_COLUMN_IDS.has(id))
        .map(id => ({ id, label: ARTIST_COLUMN_LABELS.get(id) ?? id })),
    [visibleColumnIds]
  )

  // Falls back rather than holding its own id, so hiding the charted column
  // cannot strand the chart on a measure with no column behind it.
  const measure = useMemo(
    () =>
      measures.find(entry => entry.id === activeSortId) ?? measures[0] ?? null,
    [activeSortId, measures]
  )

  const handleMeasureChange = useCallback(
    (next: ChartMeasure) =>
      onSortingChange([{ id: next.id, desc: !RANK_COLUMN_IDS.has(next.id) }]),
    [onSortingChange]
  )

  return { measures, measure, handleMeasureChange }
}
