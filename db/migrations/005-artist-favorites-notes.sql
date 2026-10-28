-- Per-user favorites and notes for the artists grid, joined into /api/artists.
--
-- The foreign keys point at `artists`, not `artist_stats` -- you cannot
-- reference a materialized view. Like 004 this references "user", so
-- db/auth-schema.sql must be applied first on a fresh database.
--
-- Does NOT touch artist_stats, so no `npm run db:refresh` afterwards.
-- Every statement is `if not exists`, so this is safe to re-run.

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
