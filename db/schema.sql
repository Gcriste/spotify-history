-- Domain schema, full desired state. The counterpart to db/auth-schema.sql,
-- which holds the Better Auth tables.
--
-- Applied by hand in the Neon SQL Editor. Kept in git so the intended schema
-- lives in the repo rather than only in the deployed database. An existing
-- database gets here via db/migrations/002-lastfm-data.sql.
--
-- Data comes from the Last.fm API rather than Spotify: Spotify's Web API
-- exposes `popularity` (0-100) but never play counts, and has no endpoint for
-- full listening history. Last.fm publishes real `playcount`/`listeners`
-- figures and real timestamped scrobbles, which is what this schema stores.
--
-- Five sections:
--   1. catalog      -- artists / albums / tracks, global, one row per entity
--   2. chart_*      -- ranked "most played" snapshots, the aggregate metrics
--   3. plays        -- individual timestamped listening events
--   4. preferences  -- per-user UI state
--   5. artist_stats -- the materialized view behind the artists grid
--
-- ORDERING NOTE: section 4 has a foreign key into the Better Auth `user`
-- table, so db/auth-schema.sql must be applied BEFORE this file on a fresh
-- database. The two files were independent until that table was added.

-- Backs the `name ilike '%term%'` search on artist_stats in section 5.
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- 1. Catalog
-- ---------------------------------------------------------------------------

-- `artist_id` is a slug derived from the name, NOT the MusicBrainz id.
-- Last.fm leaves `mbid` blank on a large fraction of responses, so keying on
-- it would silently drop rows. `mbid` is kept when present for later
-- cross-referencing against MusicBrainz.
create table if not exists artists (
  artist_id  text        primary key,
  name       text        not null,
  mbid       text,
  url        text,
  image_url  text,
  listeners  bigint,
  playcount  bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists albums (
  album_id   text        primary key,
  name       text        not null,
  artist_id  text        not null references artists (artist_id) on delete cascade,
  mbid       text,
  url        text,
  image_url  text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- `album_id` is nullable: scrobbles and chart entries frequently arrive with a
-- track and artist but no album attached.
create table if not exists tracks (
  track_id    text        primary key,
  name        text        not null,
  artist_id   text        not null references artists (artist_id) on delete cascade,
  album_id    text        references albums (album_id) on delete set null,
  mbid        text,
  url         text,
  duration_ms integer,
  listeners   bigint,
  playcount   bigint,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists albums_artist_idx on albums (artist_id);
create index if not exists tracks_artist_idx on tracks (artist_id);
create index if not exists tracks_album_idx  on tracks (album_id);

-- ---------------------------------------------------------------------------
-- 2. Chart snapshots -- the "most played" metrics
-- ---------------------------------------------------------------------------

-- Snapshot-per-request rather than a single flat table, so repeated ingest
-- runs accumulate a time series of chart positions instead of overwriting.
-- `country` is set for geo_* types, `tag` for tag_*, `source_artist_id` for
-- artist_top_* -- exactly one of the three, or none for the global charts.
create table if not exists chart_snapshots (
  id               bigserial   primary key,
  chart_type       text        not null,
  country          text,
  tag              text,
  source_artist_id text        references artists (artist_id) on delete cascade,
  -- Absolute position of a paged chart's first entry, so an entry's true rank
  -- is `rank_offset + rank`. The Last.fm API numbers every page from 1, and
  -- `chart.getTopArtists` is fetched as five pages of 200 -- without this the
  -- page number is lost and rank 1 exists five times. Zero for every
  -- single-page chart. Stored here rather than by rewriting
  -- `chart_entries.rank`, which would mutate a primary-key column and destroy
  -- the raw API response.
  rank_offset      integer     not null default 0,
  captured_at      timestamptz not null default now()
);

-- One row per ranked position. `artist_id` is always set; `track_id` and
-- `album_id` only for the chart types that rank those.
create table if not exists chart_entries (
  snapshot_id bigint  not null references chart_snapshots (id) on delete cascade,
  rank        integer not null,
  artist_id   text    references artists (artist_id) on delete cascade,
  track_id    text    references tracks (track_id) on delete cascade,
  album_id    text    references albums (album_id) on delete cascade,
  listeners   bigint,
  playcount   bigint,
  primary key (snapshot_id, rank)
);

create index if not exists chart_snapshots_type_idx  on chart_snapshots (chart_type, captured_at desc);
create index if not exists chart_entries_artist_idx  on chart_entries (artist_id);
create index if not exists chart_entries_track_idx   on chart_entries (track_id);

-- ---------------------------------------------------------------------------
-- 3. Play events -- CURRENTLY UNUSED AND EMPTY
-- ---------------------------------------------------------------------------
--
-- Nothing populates these two tables. They were built for individual
-- timestamped listening events, which the chart tables above cannot provide:
-- every chart_snapshots row from a single ingest run shares one capture
-- instant, so there is no date axis until the ingest has been re-run over
-- time.
--
-- The scrobble crawl written to fill them was removed. It worked, but
-- `artist.getTopFans` no longer exists in the Last.fm API, leaving
-- `user.getFriends` as the only user-discovery path -- and that surfaced
-- `bbc1xtra`, the BBC Radio 1Xtra station account. Station accounts scrobble
-- around the clock, which flattens the hour-of-day distribution and turns
-- "top artists" into playlist rotation rather than anyone's taste.
--
-- Kept rather than dropped because the shape is still right if real play
-- events are ever wanted. Two ways to fill them: re-run `ingest:charts` on a
-- schedule to build a genuine time series in chart_snapshots instead, or
-- import a Spotify "Extended streaming history" privacy export -- the column
-- names below deliberately mirror that export's JSON fields.

create table if not exists scrobble_users (
  username      text primary key,
  realname      text,
  country       text,
  playcount     bigint,
  registered_at timestamptz,
  fetched_at    timestamptz not null default now()
);

-- `source` distinguishes real Last.fm scrobbles from generated fill, so the
-- two are never silently conflated in a dashboard aggregate.
create table if not exists plays (
  id        bigserial   primary key,
  username  text        not null references scrobble_users (username) on delete cascade,
  track_id  text        not null references tracks (track_id) on delete cascade,
  artist_id text        not null references artists (artist_id) on delete cascade,
  album_id  text        references albums (album_id) on delete set null,
  played_at timestamptz not null,
  source    text        not null default 'lastfm'
);

-- Makes re-running an ingest idempotent via `on conflict do nothing`: the same
-- user cannot scrobble the same track at the same instant twice.
create unique index if not exists plays_dedup_idx
  on plays (username, track_id, played_at);

create index if not exists plays_user_time_idx on plays (username, played_at desc);
create index if not exists plays_artist_idx    on plays (artist_id);
create index if not exists plays_track_idx     on plays (track_id);
create index if not exists plays_time_idx      on plays (played_at desc);
create index if not exists plays_source_idx    on plays (source);

-- ---------------------------------------------------------------------------
-- 4. User preferences
-- ---------------------------------------------------------------------------

-- Per-user column layout for the artists grid. The foreign key means
-- db/auth-schema.sql must be applied before this file -- see the note at the top.

create table if not exists table_preferences (
  user_id    text        not null references "user" ("id") on delete cascade,
  table_key  text        not null,
  -- {"version": 1, "columns": [{"id": "name", "visible": true}, ...]}
  -- ARRAY ORDER IS THE COLUMN ORDER. One ordered list rather than separate
  -- `order` and `hidden` arrays, which could disagree with each other.
  config     jsonb       not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, table_key),
  constraint table_preferences_config_is_object
    check (jsonb_typeof(config) = 'object')
);

-- No secondary index: the primary key leads with `user_id`, which is every
-- lookup this table serves.

-- ---------------------------------------------------------------------------
-- 4b. Per-user artist state
-- ---------------------------------------------------------------------------
--
-- Joined into /api/artists so a signed-in visitor's page carries their own
-- flags. Like section 4, these reference "user" -- see the ordering note at the
-- top of this file.

-- ROW EXISTENCE IS THE FAVORITE: no boolean column, so there is no
-- `favorited = false` row to keep in sync and no third state.
create table if not exists artist_favorites (
  user_id    text        not null references "user" ("id")       on delete cascade,
  artist_id  text        not null references artists (artist_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artist_id)
);

-- One note per (user, artist); the composite key is the upsert target.
-- Clearing the text deletes the row rather than storing a blank, which the
-- check makes unrepresentable -- so a null `body` always means "no note".
create table if not exists artist_notes (
  user_id    text        not null references "user" ("id")       on delete cascade,
  artist_id  text        not null references artists (artist_id) on delete cascade,
  body       text        not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, artist_id),
  constraint artist_notes_body_not_blank check (length(btrim(body)) > 0),
  -- Bounded here as well as in the route: this is rendered into a table cell,
  -- and a route-only limit is one forgotten branch from a megabyte of text in
  -- a 50-row payload.
  constraint artist_notes_body_length check (length(body) <= 2000)
);

-- Both primary keys already serve the grid's join. These cover the other
-- direction: Postgres does not index the referencing side of a foreign key, so
-- without them deleting an artist sequentially scans both tables to cascade.
create index if not exists artist_favorites_artist_idx on artist_favorites (artist_id);
create index if not exists artist_notes_artist_idx     on artist_notes (artist_id);

-- ---------------------------------------------------------------------------
-- 5. artist_stats -- the materialized view behind the artists grid
-- ---------------------------------------------------------------------------
--
-- Last because it reads every table above. On a fresh database it is created
-- empty, which is correct -- the grid renders its no-rows state. `with data`
-- (the default) rather than `with no data`, which would make every select
-- raise "has not been populated" and 500 the API.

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
