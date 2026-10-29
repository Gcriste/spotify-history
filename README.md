# StarChart

A browser over the Last.fm charts. StarChart ingests Last.fm's global, per-country and per-genre "most played" charts into Postgres, then presents them as a sortable 26-column artist grid — listeners, play counts, plays-per-listener, countries reached, genre ranks, catalog depth — with per-user favorites, notes and column layouts on top.

It is **not** a Spotify app, and **not** a personal listening-history app. Every signed-in user sees the same public aggregate chart data; only favorites, notes and column layout differ per user. The reason the data comes from Last.fm is recorded in [`db/schema.sql`](db/schema.sql): Spotify's Web API exposes a 0-100 `popularity` score but never raw play counts, and has no endpoint for full listening history.

## Stack

- Next.js 15 (App Router, Turbopack in dev) · React 18 · TypeScript
- Tailwind CSS 3 + `@tailwindcss/forms`
- Postgres on Neon (`@neondatabase/serverless`, `pg`)
- Better Auth (email/password)
- TanStack Query + TanStack Table · `@dnd-kit` for column reordering

## Setup

Requires Node >=24.

```bash
npm install
cp .env.example .env   # then fill in the values
```

| Key | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `BETTER_AUTH_SECRET` | Session signing secret |
| `BETTER_AUTH_URL` | App origin, e.g. `http://localhost:3000` |
| `LASTFM_API_KEY` | Last.fm Web Services API key |

Apply `db/schema.sql`, then any files in `db/migrations/` that postdate it, in filename order. There is no migration runner — the SQL is applied by hand.

```bash
npm run dev
```

## Data

The app reads only from Postgres; nothing calls Last.fm at request time. To populate or refresh the snapshot:

```bash
npm run ingest:charts   # global, 54 country, genre and per-artist passes (~900 requests)
npm run db:refresh      # rebuild the artist_stats materialized view
```

`ingest:charts` throttles itself and backs off on 429 and 5xx responses, so a full run takes a while. `db:refresh` must follow it — the grid reads `artist_stats`, not the raw snapshot tables.

## Scripts

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the build |
| `npm run lint` | ESLint |
| `npm run typecheck:scripts` | Typecheck the ingest code under `scripts/` |
