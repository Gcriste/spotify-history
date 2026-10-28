-- Adds `chart_snapshots.rank_offset` (fixing the global-chart paging bug) and
-- the `artist_stats` materialized view behind the artists grid.
--
-- The view is DROPPED AND RECREATED rather than guarded with `if not exists`,
-- which is a no-op when the view already exists even if the definition
-- changed. Every future column addition should be a new migration of this same
-- shape. No `cascade`: if something ever depends on the view, fail loudly.
--
-- Refresh after every ingest -- `scripts/ingest-charts.mts` does it at the end
-- of a run, or `npm run db:refresh`.

-- ---------------------------------------------------------------------------
-- 1. Global chart paging fix
-- ---------------------------------------------------------------------------

alter table chart_snapshots
  add column if not exists rank_offset integer not null default 0;

-- `chart.getTopArtists` was fetched as five pages of 200 with page-local ranks
-- and no page number stored, so rank 1 existed five times. Snapshot ids are a
-- bigserial assigned in page order, which recovers it; verified to produce zero
-- duplicate absolute ranks.
--
-- Correct only for rows written before the ingest fix -- exactly the rows still
-- at the default 0, hence the guard, which also makes this re-runnable. Apply
-- this together with the ingest fix: running the old script against a migrated
-- database would write fresh snapshots at offset 0 and poison the heuristic.
update chart_snapshots s
set rank_offset = (recovered.seq - 1) * 200
from (
  select id, row_number() over (order by id) as seq
  from chart_snapshots
  where chart_type = 'global_artists'
    and rank_offset = 0
) recovered
where s.id = recovered.id
  and recovered.seq > 1;

-- ---------------------------------------------------------------------------
-- 2. Trigram search
-- ---------------------------------------------------------------------------

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- 3. artist_stats
-- ---------------------------------------------------------------------------

drop materialized view if exists artist_stats;

create materialized view artist_stats as
with
global_rank as (
  select e.artist_id,
         min(s.rank_offset + e.rank)::int as global_rank
  from chart_entries e
  join chart_snapshots s on s.id = e.snapshot_id
  where s.chart_type = 'global_artists'
    and e.artist_id is not null
  group by e.artist_id
),

-- `tag_artists` ONLY, never `tag_tracks`: a tag's track chart ranks individual
-- songs, so one lounge cover labels Billie Eilish "bossa nova" and Kanye West
-- "gospel". Costs almost no coverage (8,306 artists vs 8,657). `geo_rank` is
-- restricted the same way for the same reason.
tag_rank as (
  select e.artist_id, s.tag, min(e.rank) as best
  from chart_entries e
  join chart_snapshots s on s.id = e.snapshot_id
  where s.chart_type = 'tag_artists'
    and s.tag is not null
    and e.artist_id is not null
  group by e.artist_id, s.tag
),
genres as (
  select artist_id,
         array_agg(tag order by best, tag) as genres,
         count(*)::int                     as genre_count,
         min(best)::int                    as best_genre_rank
  from tag_rank
  group by artist_id
),

geo_rank as (
  select e.artist_id, s.country, min(e.rank) as best
  from chart_entries e
  join chart_snapshots s on s.id = e.snapshot_id
  where s.chart_type = 'geo_artists'
    and s.country is not null
    and e.artist_id is not null
  group by e.artist_id, s.country
),
geo as (
  select artist_id,
         count(*)::int                             as countries,
         array_agg(country order by best, country) as top_countries,
         min(best)::int                            as best_country_rank
  from geo_rank
  group by artist_id
),

-- Counts what the ingest has seen, not a discography -- the grid labels these
-- "Known tracks" / "Known albums". `sum(bigint)` returns numeric, hence the cast.
track_stats as (
  select artist_id,
         count(*)::int          as track_count,
         sum(playcount)::bigint as track_playcount,
         avg(duration_ms)::int  as avg_duration_ms
  from tracks
  group by artist_id
),
-- `nulls last` rather than filtering: falling back to alphabetical keeps a
-- track name for all 33% of artists with any track, not just the 4.7% with
-- track playcounts.
top_track as (
  select distinct on (artist_id) artist_id, name
  from tracks
  order by artist_id, playcount desc nulls last, name, track_id
),

album_stats as (
  select artist_id, count(*)::int as album_count
  from albums
  group by artist_id
),
-- The only real cover art: `artists.image_url` is one Last.fm placeholder
-- repeated across all 9,577 non-null rows.
top_album as (
  select distinct on (e.artist_id)
         e.artist_id, al.name, al.image_url
  from chart_entries e
  join chart_snapshots s on s.id = e.snapshot_id
  join albums al on al.album_id = e.album_id
  where s.chart_type = 'artist_top_albums'
    and e.artist_id is not null
  order by e.artist_id, e.rank, al.album_id
),

-- An entry with no track and no album ranks the artist; one with a track ranks
-- a song of theirs. Different signals, counted apart.
chart_activity as (
  select artist_id,
         count(*)::int as chart_entries,
         count(*) filter (where track_id is null and album_id is null)::int
           as artist_appearances,
         count(*) filter (where track_id is not null)::int
           as track_appearances
  from chart_entries
  where artist_id is not null
  group by artist_id
)

select
  a.artist_id,
  a.name,
  a.url,
  a.mbid,
  ta.image_url,

  g.genres,
  g.genres[1]                as top_genre,
  coalesce(g.genre_count, 0) as genre_count,
  g.best_genre_rank,

  a.listeners,
  a.playcount,
  round(a.playcount::numeric / nullif(a.listeners, 0), 2) as plays_per_listener,
  gr.global_rank,

  coalesce(geo.countries, 0) as countries,
  geo.top_countries,
  geo.top_countries[1]       as best_country,
  geo.best_country_rank,

  coalesce(t.track_count, 0)  as track_count,
  coalesce(al.album_count, 0) as album_count,
  t.track_playcount,
  tt.name as top_track,
  ta.name as top_album,
  t.avg_duration_ms,

  coalesce(ca.chart_entries, 0)      as chart_entries,
  coalesce(ca.artist_appearances, 0) as artist_appearances,
  coalesce(ca.track_appearances, 0)  as track_appearances
from artists a
left join global_rank    gr  on gr.artist_id  = a.artist_id
left join genres         g   on g.artist_id   = a.artist_id
left join geo            geo on geo.artist_id = a.artist_id
left join track_stats    t   on t.artist_id   = a.artist_id
left join top_track      tt  on tt.artist_id  = a.artist_id
left join album_stats    al  on al.artist_id  = a.artist_id
left join top_album      ta  on ta.artist_id  = a.artist_id
left join chart_activity ca  on ca.artist_id  = a.artist_id;

-- Required by `refresh ... concurrently`, which otherwise takes an ACCESS
-- EXCLUSIVE lock and blocks every read.
create unique index artist_stats_artist_id_idx on artist_stats (artist_id);

create index artist_stats_name_trgm_idx on artist_stats using gin (name gin_trgm_ops);

-- No per-column sort indexes on purpose: sorting 10,012 narrow rows is a few
-- milliseconds, and covering 20 sortable columns both ways means 40 indexes
-- rebuilt on every refresh. If you ever add one, spell out `desc nulls last` --
-- Postgres defaults DESC to NULLS FIRST, so `(playcount desc, artist_id)` is
-- silently never used by `order by playcount desc nulls last`.
