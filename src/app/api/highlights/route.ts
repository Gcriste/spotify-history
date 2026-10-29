import { NextResponse } from 'next/server'
import { selectHighlights } from '@/lib/highlights'

/**
 * Without this, Next evaluates the handler during `next build` and tries to
 * reach the database at build time, then serves the result as a static file.
 */
export const dynamic = 'force-dynamic'

/**
 * No params and no `getOwnerKey()`, unlike /api/artists: every figure here is
 * a global chart number, so there is nothing session-dependent to join.
 */
export async function GET() {
  try {
    const payload = await selectHighlights()
    return NextResponse.json(payload)
  } catch (error) {
    console.error('GET /api/highlights failed', error)
    return NextResponse.json(
      { error: 'Could not load highlights.' },
      { status: 500 }
    )
  }
}
