import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { mergeColumnConfig } from '@/lib/artist-columns'
import { getOwnerKey } from '@/lib/owner'
import { parseColumnPrefs } from '@/lib/table-preferences-query'
import { selectColumnConfig, upsertColumnConfig } from '@/lib/table-preferences'

export const dynamic = 'force-dynamic'

/**
 * Signed out gets 200 with defaults, not 401: `/` is public and the grid works
 * fine without an account. `canSave` tells the UI whether to offer Save or
 * Apply. Middleware covers only `/profile`, so this calls `getOwnerKey` itself.
 */
export async function GET() {
  try {
    const ownerKey = await getOwnerKey()
    const saved = ownerKey ? await selectColumnConfig(ownerKey) : null

    return NextResponse.json({
      columns: mergeColumnConfig(saved),
      saved: saved !== null,
      canSave: ownerKey !== ''
    })
  } catch (error) {
    console.error('GET /api/table-preferences failed', error)
    return NextResponse.json(
      { error: 'Could not load your column layout.' },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  // From the session only -- there is no userId in the body to forge.
  const ownerKey = await getOwnerKey()
  if (!ownerKey) {
    return NextResponse.json(
      { error: 'Sign in to save your column layout.' },
      { status: 401 }
    )
  }

  // `request.json()` rejects on malformed input, so this needs its own catch
  // or a truncated payload reports as a 500 and reads as our bug.
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Request body was not valid JSON.' },
      { status: 400 }
    )
  }

  const raw =
    typeof body === 'object' && body !== null
      ? (body as { columns?: unknown }).columns
      : undefined
  const parsed = parseColumnPrefs(raw)

  if (!parsed) {
    return NextResponse.json(
      { error: 'Column layout was not in the expected format.' },
      { status: 400 }
    )
  }

  // Merged before storing so the row is always catalog-complete.
  const columns = mergeColumnConfig(parsed)

  try {
    await upsertColumnConfig(ownerKey, columns)
    return NextResponse.json({ columns, saved: true, canSave: true })
  } catch (error) {
    console.error('PUT /api/table-preferences failed', error)
    return NextResponse.json(
      { error: 'Could not save your column layout.' },
      { status: 500 }
    )
  }
}
