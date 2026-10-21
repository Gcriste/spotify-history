-- Adds the Last.fm domain tables: catalog (artists/albums/tracks), chart
-- snapshots, and play events.
--
-- This is the first domain migration -- before it the database held only the
-- Better Auth tables. A fresh database should use db/schema.sql instead, which
-- carries the same tables plus the commentary explaining them.
--
-- Every statement is `if not exists`, so this is safe to re-run.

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

create table if not exists chart_snapshots (
  id               bigserial   primary key,
  chart_type       text        not null,
  country          text,
  tag              text,
  source_artist_id text        references artists (artist_id) on delete cascade,
  captured_at      timestamptz not null default now()
);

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

create index if not exists chart_snapshots_type_idx on chart_snapshots (chart_type, captured_at desc);
create index if not exists chart_entries_artist_idx on chart_entries (artist_id);
create index if not exists chart_entries_track_idx  on chart_entries (track_id);

create table if not exists scrobble_users (
  username      text primary key,
  realname      text,
  country       text,
  playcount     bigint,
  registered_at timestamptz,
  fetched_at    timestamptz not null default now()
);

create table if not exists plays (
  id        bigserial   primary key,
  username  text        not null references scrobble_users (username) on delete cascade,
  track_id  text        not null references tracks (track_id) on delete cascade,
  artist_id text        not null references artists (artist_id) on delete cascade,
  album_id  text        references albums (album_id) on delete set null,
  played_at timestamptz not null,
  source    text        not null default 'lastfm'
);

create unique index if not exists plays_dedup_idx
  on plays (username, track_id, played_at);

create index if not exists plays_user_time_idx on plays (username, played_at desc);
create index if not exists plays_artist_idx    on plays (artist_id);
create index if not exists plays_track_idx     on plays (track_id);
create index if not exists plays_time_idx      on plays (played_at desc);
create index if not exists plays_source_idx    on plays (source);
