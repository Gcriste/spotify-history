/**
 * Minimal Last.fm Web Services client.
 *
 * Last.fm is the data source rather than Spotify because Spotify's Web API
 * exposes `popularity` (a 0-100 score) but never play counts, and has no
 * endpoint for listening history beyond the last 50 tracks. Last.fm publishes
 * real `playcount`/`listeners` figures and real timestamped scrobbles.
 *
 * Read methods need only an API key -- no OAuth, no user consent.
 */

const API_ROOT = 'https://ws.audioscrobbler.com/2.0/'

/**
 * Last.fm publishes no numeric rate limit, but warns that accounts making
 * "several calls per second" may be suspended. Requests are serialised and
 * spaced by this interval rather than fired in parallel.
 */
const MIN_REQUEST_INTERVAL_MS = 250

const MAX_ATTEMPTS = 5

export type LastfmImage = {
  '#text'?: string
  size?: string
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

let lastRequestAt = 0

const throttle = async () => {
  const waitFor = lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now()
  if (waitFor > 0) await sleep(waitFor)
  lastRequestAt = Date.now()
}

const apiKey = () => {
  const key = process.env.LASTFM_API_KEY
  if (!key) {
    throw new Error(
      'LASTFM_API_KEY is not set. Create one at https://www.last.fm/api/account/create and add it to .env'
    )
  }
  return key
}

/**
 * Last.fm signals API-level failures with HTTP 200 and an `error` code in the
 * body, so the status code alone is not enough to tell success from failure.
 *
 * Codes worth distinguishing: 6 is "no such user/artist" (permanent -- the
 * caller should skip it), 29 is rate limiting, 8/11/16 are transient.
 */
export class LastfmError extends Error {
  code: number

  constructor(code: number, message: string) {
    super(`Last.fm error ${code}: ${message}`)
    this.code = code
    this.name = 'LastfmError'
  }
}

const RETRYABLE_CODES = new Set([8, 11, 16, 29])

export const lastfm = async <T extends object>(
  method: string,
  params: Record<string, string | number | undefined> = {}
): Promise<T> => {
  const query = new URLSearchParams({
    method,
    api_key: apiKey(),
    format: 'json'
  })

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value))
  })

  let lastError: unknown

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    await throttle()

    try {
      const response = await fetch(`${API_ROOT}?${query}`, {
        headers: { 'User-Agent': 'spotify-history/0.1 (local data ingest)' }
      })

      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get('retry-after'))
        const backoff = Number.isFinite(retryAfter)
          ? retryAfter * 1000
          : 500 * 2 ** attempt
        lastError = new Error(`HTTP ${response.status}`)
        await sleep(backoff)
        continue
      }

      const body = (await response.json()) as T & {
        error?: number
        message?: string
      }

      if (body.error) {
        const error = new LastfmError(body.error, body.message ?? 'unknown')
        // A permanent error (bad user, bad artist) must not burn five attempts.
        if (!RETRYABLE_CODES.has(body.error)) throw error
        lastError = error
        await sleep(500 * 2 ** attempt)
        continue
      }

      return body
    } catch (error) {
      if (error instanceof LastfmError) throw error
      // Network-level failure: retry with backoff.
      lastError = error
      await sleep(500 * 2 ** attempt)
    }
  }

  throw new Error(
    `${method} failed after ${MAX_ATTEMPTS} attempts: ${String(lastError)}`
  )
}

/**
 * Last.fm collapses single-element collections into a bare object instead of a
 * one-element array, and omits the key entirely when empty. Every list read
 * from a response goes through here -- forgetting it is the classic Last.fm
 * parsing bug, and it only shows up on the rare artist with one album.
 */
export const asArray = <T extends unknown>(
  value: T | T[] | undefined | null
): T[] => {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

/** Largest non-empty image URL from Last.fm's size-ordered image array. */
export const largestImage = (images: LastfmImage[] | undefined): string | null => {
  const urls = asArray(images)
    .map(image => image['#text'])
    .filter((url): url is string => Boolean(url))
  return urls.length ? urls[urls.length - 1] : null
}

/**
 * Stable surrogate key derived from a name.
 *
 * Last.fm leaves `mbid` blank on a large fraction of responses, so MBIDs
 * cannot be the primary key without silently dropping rows. Names are the only
 * identifier always present.
 */
export const slugify = (value: string): string => {
  const slug = value
    .normalize('NFD')
    // Strip combining marks so "Beyoncé" and "Beyonce" converge.
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180)

  // Names written entirely in a non-Latin script slug to an empty string, so
  // fall back to a hash rather than collapsing them all onto one key.
  if (slug) return slug

  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return `x-${(hash >>> 0).toString(36)}`
}

export const artistKey = (name: string) => slugify(name)

export const trackKey = (artistName: string, trackName: string) =>
  `${slugify(artistName)}--${slugify(trackName)}`

export const albumKey = (artistName: string, albumName: string) =>
  `${slugify(artistName)}--${slugify(albumName)}`
