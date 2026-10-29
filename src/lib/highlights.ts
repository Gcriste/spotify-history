import 'server-only'
import { getSql } from './db'

/** Postgres sends `bigint` as a string, which `formatCompact` renders as NaN. */
const toNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const text = (value: unknown): string => (value == null ? '' : String(value))

const HIGHLIGHTS = [
  { kind: 'top_listeners', label: 'Most listeners', unit: 'listeners' },
  { kind: 'top_plays', label: 'Most plays', unit: 'plays' },
  { kind: 'top_chart_entries', label: 'Most chart entries', unit: 'entries' },
  { kind: 'top_track_listeners', label: 'Most-heard track', unit: 'listeners' },
  { kind: 'deepest_catalog', label: 'Deepest catalog', unit: 'known tracks' }
] as const

type HighlightKind = (typeof HIGHLIGHTS)[number]['kind']

export type Highlight = {
  /** React key only. */
  kind: HighlightKind
  label: string
  /** Follows the figure: "9.3M listeners". */
  unit: string
  artistId: string
  /** The thing being ranked: an artist name, or a track title. */
  subject: string
  /** The artist behind a ranked track. Null on the artist-level tiles. */
  detail: string | null
  value: number
}

export type HighlightsPayload = { highlights: Highlight[] }

/**
 * Each branch is parenthesised so its `order by ... limit 1` binds to that
 * branch. Without the parentheses Postgres reads one trailing `order by` over
 * the combined result and returns a single row for all five tiles.
 *
 * Only the first branch's aliases survive a union, but every branch casts its
 * literal -- the types still have to agree column for column. Every `order by`
 * carries a tiebreaker: these columns tie often enough that the winner could
 * otherwise change between two requests over identical data.
 */
const HIGHLIGHTS_SQL = `
  (select 'top_listeners'::text as "kind",
          artist_id             as "artistId",
          name                  as "subject",
          null::text            as "detail",
          listeners::bigint     as "value"
     from artist_stats
    where listeners is not null
    order by listeners desc, artist_id
    limit 1)
  union all
  (select 'top_plays'::text, artist_id, name, null::text, playcount::bigint
     from artist_stats
    where playcount is not null
    order by playcount desc, artist_id
    limit 1)
  union all
  (select 'top_chart_entries'::text, artist_id, name, null::text,
          chart_entries::bigint
     from artist_stats
    where chart_entries > 0
    order by chart_entries desc, artist_id
    limit 1)
  union all
  (select 'top_track_listeners'::text, t.artist_id, t.name, a.name,
          t.listeners::bigint
     from tracks t
     join artists a on a.artist_id = t.artist_id
    where t.listeners is not null
    order by t.listeners desc, t.track_id
    limit 1)
  union all
  (select 'deepest_catalog'::text, artist_id, name, null::text,
          track_count::bigint
     from artist_stats
    where track_count > 0
    order by track_count desc, artist_id
    limit 1)
`

/**
 * The five hero superlatives, read from `artist_stats` -- which must be
 * refreshed after an ingest or this serves the previous run's winners
 * (`npm run db:refresh`). Global Last.fm figures, not per-user listening: the
 * `plays` table is empty and nothing populates it.
 */
export const selectHighlights = async (): Promise<HighlightsPayload> => {
  const rows = (await getSql().query(HIGHLIGHTS_SQL)) as Record<
    string,
    unknown
  >[]

  const byKind = new Map(rows.map(row => [text(row.kind), row]))

  return {
    highlights: HIGHLIGHTS.flatMap(spec => {
      const row = byKind.get(spec.kind)
      const value = row ? toNumber(row.value) : null
      // A half-populated database shortens the row rather than rendering NaN.
      if (!row || value === null) return []

      return [
        {
          ...spec,
          artistId: text(row.artistId),
          subject: text(row.subject),
          detail: row.detail == null ? null : String(row.detail),
          value
        }
      ]
    })
  }
}
