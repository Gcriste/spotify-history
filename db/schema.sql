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
-- Three layers:
--   1. catalog      -- artists / albums / tracks, global, one row per entity
--   2. chart_*      -- ranked "most played" snapshots, the aggregate metrics
--   3. plays        -- individual timestamped listening events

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
