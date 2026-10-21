-- Adds the mailing-address columns to the Better Auth user table, backing the
-- "Mailing address" section of /profile.
--
-- The initial scaffold left these out because nothing used them, so a database
-- stood up from the first version of db/auth-schema.sql needs this file. A
-- fresh database should use db/auth-schema.sql instead, which now includes
-- these columns.
--
-- All six are nullable with no default, so this applies cleanly to a populated
-- `user` table -- no backfill required.

alter table "user" add column "addressLine1" text;

alter table "user" add column "addressLine2" text;

alter table "user" add column "addressCity" text;

alter table "user" add column "addressState" text;

alter table "user" add column "addressPostalCode" text;

alter table "user" add column "addressCountry" text;
