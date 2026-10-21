import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { DEFAULT_LIMIT, MAX_LIMIT, selectTopArtists } from '@/lib/artists'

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
 * A page of artists, most-played first.
 *
 * No auth: this is global public chart data, not per-user. The middleware
 * matcher covers only `/profile`, so nothing guards this route.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams

  const limit = clampParam(params.get('limit'), DEFAULT_LIMIT, 1, MAX_LIMIT)
  const offset = clampParam(params.get('offset'), 0, 0, Number.MAX_SAFE_INTEGER)

  try {
    const page = await selectTopArtists({ limit, offset })
    return NextResponse.json(page)
  } catch (error) {
    console.error('GET /api/artists failed', error)
    return NextResponse.json(
      { error: 'Could not load artists.' },
      { status: 500 }
    )
  }
}
