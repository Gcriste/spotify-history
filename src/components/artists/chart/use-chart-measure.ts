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
  sortId: string
  onSortingChange: OnChangeFn<SortingState>
}

export const useChartMeasure = ({
  visibleColumnIds,
  sortId,
  onSortingChange
}: Options) => {
  const measures = useMemo(
    () =>
      visibleColumnIds
        .filter(id => NUMERIC_COLUMN_IDS.has(id) && SORTABLE_COLUMN_IDS.has(id))
        .map(id => ({ id, label: ARTIST_COLUMN_LABELS.get(id) ?? id })),
    [visibleColumnIds]
  )

  const measure = useMemo(
    () => measures.find(entry => entry.id === sortId) ?? measures[0] ?? null,
    [measures, sortId]
  )

  const handleMeasureChange = useCallback(
    (next: ChartMeasure) =>
      onSortingChange([{ id: next.id, desc: !RANK_COLUMN_IDS.has(next.id) }]),
    [onSortingChange]
  )

  return { measures, measure, handleMeasureChange }
}
