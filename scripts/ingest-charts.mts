/**
 * Ingests Last.fm chart data: the "most played" metrics.
 *
 * Four passes, widening from global to specific:
 *   1. global  -- chart.getTopArtists / chart.getTopTracks
 *   2. geo     -- the same per country
 *   3. tag     -- the same per genre tag
 *   4. artist  -- artist.getTopTracks / artist.getTopAlbums for the artists
 *                 discovered above
 *
 * Each API call becomes one `chart_snapshots` row plus its ranked
 * `chart_entries`, so repeated runs accumulate a time series rather than
 * overwriting. This pass alone is the guaranteed row volume -- unlike scrobble
 * collection it depends on nothing but the API key.
 *
 * Usage: node --env-file=.env scripts/ingest-charts.mts [--artists 300] [--pages 5]
 */

import {
  lastfm,
  asArray,
  largestImage,
  artistKey,
  trackKey,
  albumKey,
  LastfmError,
  type LastfmImage
} from './lastfm.mts'
import {
  createPool,
  insertChartEntries,
  insertSnapshot,
  refreshArtistStats,
  reportCounts,
  upsertAlbums,
  upsertArtists,
  upsertTracks,
  type Row
} from './db.mts'

/** The rank offset is derived from this; drifting apart corrupts every rank. */
const GLOBAL_PAGE_SIZE = 200

type RawArtist = {
  name: string
  mbid?: string
  url?: string
  playcount?: string
  listeners?: string
  image?: LastfmImage[]
}

type RawTrack = {
  name: string
  mbid?: string
  url?: string
  duration?: string
  playcount?: string
  listeners?: string
  artist?: RawArtist | string
  image?: LastfmImage[]
}

type RawAlbum = {
  name: string
  mbid?: string
  url?: string
  playcount?: string
  artist?: RawArtist | string
  image?: LastfmImage[]
}

const COUNTRIES = [
  'United States', 'United Kingdom', 'Germany', 'France', 'Brazil', 'Japan',
  'Canada', 'Australia', 'Spain', 'Italy', 'Netherlands', 'Sweden', 'Norway',
  'Finland', 'Denmark', 'Poland', 'Russian Federation', 'Mexico', 'Argentina',
  'Chile', 'Colombia', 'Portugal', 'Ireland', 'Belgium', 'Austria',
  'Switzerland', 'Czech Republic', 'Greece', 'Turkey', 'Ukraine', 'Romania',
  'Hungary', 'India', 'Indonesia', 'Philippines', 'Thailand', 'Viet Nam',
  'China', 'Korea, Republic of', 'Taiwan', 'Israel', 'South Africa', 'Egypt',
  'New Zealand', 'Singapore', 'Malaysia', 'Peru', 'Venezuela', 'Croatia',
  'Serbia', 'Bulgaria', 'Lithuania', 'Estonia', 'Iceland'
]

const TAGS = [
  'rock', 'pop', 'alternative', 'indie', 'electronic', 'hip-hop', 'jazz',
  'metal', 'classical', 'punk', 'folk', 'blues', 'soul', 'funk', 'reggae',
  'country', 'ambient', 'experimental', 'techno', 'house', 'disco', 'rnb',
  'hardcore', 'industrial', 'grunge', 'britpop', 'shoegaze', 'post-rock',
  'psychedelic', 'progressive rock', 'heavy metal', 'death metal',
  'black metal', 'thrash metal', 'doom metal', 'emo', 'ska', 'dub',
  'drum and bass', 'dubstep', 'trance', 'trip-hop', 'downtempo', 'idm',
  'synthpop', 'new wave', 'post-punk', 'garage rock', 'singer-songwriter',
  'acoustic', 'instrumental', 'soundtrack', 'world', 'latin', 'bossa nova',
  'salsa', 'afrobeat', 'k-pop', 'j-pop', 'gospel', 'blues rock',
  'hard rock', 'glam rock', 'rockabilly', 'surf rock', 'math rock',
  'noise rock', 'lo-fi', 'chillout', 'minimal', 'electro', 'breakbeat',
  'jungle', 'grime', 'trap', 'cloud rap', 'boom bap', 'conscious hip hop',
  'neo-soul', 'contemporary rnb', 'motown', 'doo-wop', 'swing', 'bebop',
  'free jazz', 'fusion', 'smooth jazz', 'baroque', 'opera', 'chamber music',
  'minimalism', 'avant-garde', 'drone', 'dark ambient', 'vaporwave',
  'city pop', 'bluegrass', 'americana', 'alt-country', 'celtic', 'flamenco'
]

const arg = (name: string, fallback: number): number => {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  const value = Number(process.argv[index + 1])
  return Number.isFinite(value) ? value : fallback
}

const num = (value: string | undefined): number | null => {
  if (value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

const artistNameOf = (artist: RawArtist | string | undefined): string | null => {
  if (!artist) return null
  if (typeof artist === 'string') return artist
  return artist.name ?? null
}

/**
 * Accumulates catalog rows across a pass and flushes them in dependency order.
 *
 * Order matters: tracks and albums carry a foreign key to artists, so every
 * artist referenced anywhere in the batch must be written first or the insert
 * fails. Deduping through Maps also collapses the heavy overlap between
 * charts -- the same few hundred artists appear in most countries.
 */
class Catalog {
  artists = new Map<string, Row>()
  albums = new Map<string, Row>()
  tracks = new Map<string, Row>()

  /**
   * `withMetrics` must be true ONLY for globally-scoped responses.
   *
   * `geo.getTopArtists` also returns a `listeners` field, but it is the count
   * *within that country* -- YOASOBI comes back as 764 listeners in Japan
   * against a global figure in the millions. Since the geo pass runs after the
   * global pass, letting it write to the artist row overwrites the global
   * number with a country-scoped one. Scoped figures belong on
   * `chart_entries`, which is per-snapshot and therefore carries its own
   * scope; the `artists` row is global by definition.
   */
  addArtist(raw: RawArtist, withMetrics = false): string | null {
    if (!raw?.name) return null
    const id = artistKey(raw.name)

    const existing = this.artists.get(id)
    const row: Row = {
      artist_id: id,
      name: raw.name,
      mbid: raw.mbid || null,
      url: raw.url || null,
      image_url: largestImage(raw.image),
      listeners: withMetrics ? num(raw.listeners) : null,
      playcount: withMetrics ? num(raw.playcount) : null
    }

    // Merge rather than replace: the same artist shows up repeatedly with
    // different fields populated depending on which endpoint returned it.
    if (existing) {
      Object.entries(row).forEach(([key, value]) => {
        if (value !== null && value !== undefined) existing[key] = value
      })
      return id
    }

    this.artists.set(id, row)
    return id
  }

  addAlbum(raw: RawAlbum): string | null {
    const artistName = artistNameOf(raw.artist)
    if (!raw?.name || !artistName) return null

    const artistId = this.addArtist(
      typeof raw.artist === 'string' ? { name: raw.artist } : raw.artist!
    )
    if (!artistId) return null

    const id = albumKey(artistName, raw.name)
    if (!this.albums.has(id)) {
      this.albums.set(id, {
        album_id: id,
        name: raw.name,
        artist_id: artistId,
        mbid: raw.mbid || null,
        url: raw.url || null,
        image_url: largestImage(raw.image)
      })
    }
    return id
  }

  /** `withMetrics` carries the same global-scope-only rule as `addArtist`. */
  addTrack(
    raw: RawTrack,
    albumId: string | null = null,
    withMetrics = false
  ): string | null {
    const artistName = artistNameOf(raw.artist)
    if (!raw?.name || !artistName) return null

    // Never from a nested artist object: those carry only name/mbid/url.
    const artistId = this.addArtist(
      typeof raw.artist === 'string' ? { name: raw.artist } : raw.artist!
    )
    if (!artistId) return null

    const id = trackKey(artistName, raw.name)
    const duration = num(raw.duration)

    const row: Row = {
      track_id: id,
      name: raw.name,
      artist_id: artistId,
      album_id: albumId,
      mbid: raw.mbid || null,
      url: raw.url || null,
      // Last.fm reports track length in seconds; the column is milliseconds.
      duration_ms: duration ? duration * 1000 : null,
      listeners: withMetrics ? num(raw.listeners) : null,
      playcount: withMetrics ? num(raw.playcount) : null
    }

    const existing = this.tracks.get(id)
    if (existing) {
      Object.entries(row).forEach(([key, value]) => {
        if (value !== null && value !== undefined) existing[key] = value
      })
      return id
    }

    this.tracks.set(id, row)
    return id
  }

  get size() {
    return this.artists.size + this.albums.size + this.tracks.size
  }
}

const main = async () => {
  const artistDepth = arg('artists', 300)
  const globalPages = arg('pages', 5)

  const pool = createPool()

  // Snapshot rows queued alongside their entries, written after the catalog
  // flush so the entries' foreign keys resolve.
  const pending: {
    chartType: string
    scope: { country?: string; tag?: string; sourceArtistId?: string }
    /** See `insertSnapshot`. Only the paged global charts set it. */
    rankOffset: number
    entries: Omit<Row, 'snapshot_id'>[]
  }[] = []

  const catalog = new Catalog()

  const addArtistChart = (
    chartType: string,
    scope: { country?: string; tag?: string },
    raws: RawArtist[],
    withMetrics = false,
    rankOffset = 0
  ) => {
    const entries = raws
      .map((raw, index) => {
        const id = catalog.addArtist(raw, withMetrics)
        if (!id) return null
        return {
          rank: index + 1,
          artist_id: id,
          track_id: null,
          album_id: null,
          listeners: num(raw.listeners),
          playcount: num(raw.playcount)
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    if (entries.length) pending.push({ chartType, scope, rankOffset, entries })
  }

  const addTrackChart = (
    chartType: string,
    scope: { country?: string; tag?: string; sourceArtistId?: string },
    raws: RawTrack[],
    withMetrics = false,
    rankOffset = 0
  ) => {
    const entries = raws
      .map((raw, index) => {
        const trackId = catalog.addTrack(raw, null, withMetrics)
        if (!trackId) return null
        const artistName = artistNameOf(raw.artist)
        return {
          rank: index + 1,
          artist_id: artistName ? artistKey(artistName) : null,
          track_id: trackId,
          album_id: null,
          listeners: num(raw.listeners),
          playcount: num(raw.playcount)
        }
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

    if (entries.length) pending.push({ chartType, scope, rankOffset, entries })
  }

  // --- 1. Global charts ----------------------------------------------------
  console.info(`Global charts (${globalPages} pages each)...`)
  for (let page = 1; page <= globalPages; page++) {
    const rankOffset = (page - 1) * GLOBAL_PAGE_SIZE

    const artists = await lastfm<{ artists?: { artist?: RawArtist[] } }>(
      'chart.getTopArtists',
      { page, limit: GLOBAL_PAGE_SIZE }
    )
    // The only globally-scoped artist/track metrics in the whole ingest.
    addArtistChart(
      'global_artists',
      {},
      asArray(artists.artists?.artist),
      true,
      rankOffset
    )

    const tracks = await lastfm<{ tracks?: { track?: RawTrack[] } }>(
      'chart.getTopTracks',
      { page, limit: GLOBAL_PAGE_SIZE }
    )
    addTrackChart(
      'global_tracks',
      {},
      asArray(tracks.tracks?.track),
      true,
      rankOffset
    )
  }
  console.info(`  catalog so far: ${catalog.size.toLocaleString()} entities`)

  // --- 2. Geo charts -------------------------------------------------------
  console.info(`Country charts (${COUNTRIES.length} countries)...`)
  for (const country of COUNTRIES) {
    try {
      const artists = await lastfm<{ topartists?: { artist?: RawArtist[] } }>(
        'geo.getTopArtists',
        { country, limit: 200 }
      )
      addArtistChart('geo_artists', { country }, asArray(artists.topartists?.artist))

      const tracks = await lastfm<{ tracks?: { track?: RawTrack[] } }>(
        'geo.getTopTracks',
        { country, limit: 200 }
      )
      addTrackChart('geo_tracks', { country }, asArray(tracks.tracks?.track))
    } catch (error) {
      // An unrecognised country name is a permanent error for that country
      // only -- keep going rather than losing the whole pass.
      console.error(`  skipped ${country}: ${String(error)}`)
    }
  }
  console.info(`  catalog so far: ${catalog.size.toLocaleString()} entities`)

  // --- 3. Tag charts -------------------------------------------------------
  console.info(`Tag charts (${TAGS.length} tags)...`)
  for (const tag of TAGS) {
    try {
      const artists = await lastfm<{ topartists?: { artist?: RawArtist[] } }>(
        'tag.getTopArtists',
        { tag, limit: 100 }
      )
      addArtistChart('tag_artists', { tag }, asArray(artists.topartists?.artist))

      const tracks = await lastfm<{ tracks?: { track?: RawTrack[] } }>(
        'tag.getTopTracks',
        { tag, limit: 100 }
      )
      addTrackChart('tag_tracks', { tag }, asArray(tracks.tracks?.track))
    } catch (error) {
      console.error(`  skipped tag ${tag}: ${String(error)}`)
    }
  }
  console.info(`  catalog so far: ${catalog.size.toLocaleString()} entities`)

  // --- 4. Per-artist deep dive --------------------------------------------
  // Ranked by the playcount already gathered, so the deep dive spends its
  // request budget on the artists that actually matter.
  const topArtists = [...catalog.artists.values()]
    .sort((a, b) => Number(b.playcount ?? 0) - Number(a.playcount ?? 0))
    .slice(0, artistDepth)

  console.info(`Per-artist charts (top ${topArtists.length} artists)...`)
  let done = 0
  for (const artist of topArtists) {
    const name = artist.name as string
    const sourceArtistId = artist.artist_id as string

    try {
      const tracks = await lastfm<{ toptracks?: { track?: RawTrack[] } }>(
        'artist.getTopTracks',
        { artist: name, limit: 50 }
      )
      // An artist's top tracks are ranked globally, so these figures are too.
      addTrackChart(
        'artist_top_tracks',
        { sourceArtistId },
        asArray(tracks.toptracks?.track),
        true
      )

      const albums = await lastfm<{ topalbums?: { album?: RawAlbum[] } }>(
        'artist.getTopAlbums',
        { artist: name, limit: 50 }
      )
      const albumEntries = asArray(albums.topalbums?.album)
        .map((raw, index) => {
          const albumId = catalog.addAlbum(raw)
          if (!albumId) return null
          return {
            rank: index + 1,
            artist_id: sourceArtistId,
            track_id: null,
            album_id: albumId,
            listeners: null,
            playcount: num(raw.playcount)
          }
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)

      if (albumEntries.length) {
        pending.push({
          chartType: 'artist_top_albums',
          scope: { sourceArtistId },
          rankOffset: 0,
          entries: albumEntries
        })
      }
    } catch (error) {
      if (error instanceof LastfmError && error.code === 6) {
        console.error(`  no such artist: ${name}`)
      } else {
        console.error(`  skipped artist ${name}: ${String(error)}`)
      }
    }

    done++
    if (done % 50 === 0) {
      console.info(`  ${done}/${topArtists.length} artists`)
    }
  }

  // --- Flush ---------------------------------------------------------------
  console.info('\nWriting catalog...')
  await upsertArtists(pool, [...catalog.artists.values()])
  console.info(`  artists: ${catalog.artists.size.toLocaleString()}`)
  await upsertAlbums(pool, [...catalog.albums.values()])
  console.info(`  albums:  ${catalog.albums.size.toLocaleString()}`)
  await upsertTracks(pool, [...catalog.tracks.values()])
  console.info(`  tracks:  ${catalog.tracks.size.toLocaleString()}`)

  console.info(`\nWriting ${pending.length.toLocaleString()} chart snapshots...`)
  let entryCount = 0
  for (const { chartType, scope, rankOffset, entries } of pending) {
    const snapshotId = await insertSnapshot(pool, chartType, scope, rankOffset)
    entryCount += await insertChartEntries(
      pool,
      entries.map(entry => ({ ...entry, snapshot_id: snapshotId }))
    )
  }
  console.info(`  chart entries: ${entryCount.toLocaleString()}`)

  console.info('\nRefreshing artist_stats...')
  await refreshArtistStats(pool)

  await reportCounts(pool)
  await pool.end()
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
