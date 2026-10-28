-- Per-user, per-table column layout, backing the "Configure columns" modal on
-- the artists grid.
--
-- ORDERING: this is the first domain table with a foreign key into the Better
-- Auth schema, so db/auth-schema.sql must now be applied BEFORE db/schema.sql
-- on a fresh database. `"user"` is quoted because it is a reserved word.
--
-- Every statement is `if not exists`, so this is safe to re-run.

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
