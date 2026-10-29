import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { SORT_FIELDS } from '@/lib/artist-columns'
import {
  DEFAULT_DIRECTION,
  DEFAULT_LIMIT,
  DEFAULT_SORT
} from '@/lib/artist-query'
import { getOwnerKey } from '@/lib/owner'
import {
  DIRECTIONS,
  MAX_LIMIT,
  MAX_SEARCH_LENGTH,
  clampParam,
  parseEnum
} from '@/lib/params'
import { selectTopArtists } from '@/lib/artists'

/**
 * Without this, Next evaluates the handler during `next build` and tries to
 * reach the database at build time, then serves the result as a static file.
 */
export const dynamic = 'force-dynamic'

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
