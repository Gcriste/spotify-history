import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  DEFAULT_DIRECTION,
  DEFAULT_LIMIT,
  DEFAULT_SORT,
  DIRECTIONS,
  MAX_LIMIT,
  MAX_SEARCH_LENGTH,
  SORT_FIELDS
} from '@/lib/artist-query'
import { getOwnerKey } from '@/lib/owner'
import { selectTopArtists } from '@/lib/artists'

/**
 * Without this, Next evaluates the handler during `next build` and tries to
 * reach the database at build time, then serves the result as a static file.
 */
export const dynamic = 'force-dynamic'

/**
 * Parses a query param into a bounded integer, ignoring junk.
 *
 * The null/empty check has to come first: `Number(null)` and `Number('')` are
 * both `0`, not `NaN`, so an absent param would sail past `Number.isFinite`
 * and get clamped to `min` instead of falling back. That made a bare
 * `/api/artists` return one row rather than the default page.
 */
const clampParam = (
  raw: string | null,
  fallback: number,
  min: number,
  max: number
): number => {
  if (raw === null || raw.trim() === '') return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(Math.trunc(parsed), min), max)
}

/**
 * Resolves a query param against a whitelist.
 *
 * Anything unrecognised falls back silently rather than 400-ing, matching how
 * `clampParam` already treats junk -- and, for `sort`, the fallback is what
 * keeps a hand-crafted param out of the `order by` clause.
 */
const parseEnum = <T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(raw as T) ? (raw as T) : fallback)

/**
 * A page of artists, most-played first by default.
 *
 * Sorting and filtering are server-side on purpose: the grid only ever holds
 * one page, so sorting what it has would rank 50 rows and call it the top of
 * 10,012.
 *
 * Public, but session-aware: the chart data is global while the `favorited`
 * and `notes` columns are joined per user. Signed out, `getOwnerKey()` returns
 * `''` and those columns come back empty rather than 401-ing a public page.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const limit = clampParam(params.get('limit'), DEFAULT_LIMIT, 1, MAX_LIMIT)
  const offset = clampParam(params.get('offset'), 0, 0, Number.MAX_SAFE_INTEGER)
  const sort = parseEnum(params.get('sort'), SORT_FIELDS, DEFAULT_SORT)
  const direction = parseEnum(params.get('dir'), DIRECTIONS, DEFAULT_DIRECTION)
  const search = (params.get('search') ?? '').trim().slice(0, MAX_SEARCH_LENGTH)

  try {
    const ownerKey = await getOwnerKey()
    const page = await selectTopArtists(
      { limit, offset, sort, direction, search },
      ownerKey
    )
    return NextResponse.json(page)
  } catch (error) {
    console.error('GET /api/artists failed', error)
    return NextResponse.json(
      { error: 'Could not load artists.' },
      { status: 500 }
    )
  }
}
