import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { CATALOGS } from '@/lib/artist-columns'
import { getOwnerKey } from '@/lib/owner'
import {
  DEFAULT_TABLE_KEY,
  TABLE_KEYS,
  mergeColumnConfig,
  parseColumnPrefs
} from '@/lib/table-preferences-query'
import { selectColumnConfig, upsertColumnConfig } from '@/lib/table-preferences'
import type { TableKey } from '@/lib/table-preferences-query'

export const dynamic = 'force-dynamic'

const parseEnum = <T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(raw as T) ? (raw as T) : fallback)

const tableKeyOf = (request: NextRequest): TableKey =>
  parseEnum(
    request.nextUrl.searchParams.get('table'),
    TABLE_KEYS,
    DEFAULT_TABLE_KEY
  )

/**
 * Signed out gets 200 with defaults, not 401: `/` is public and the grid works
 * fine without an account. `canSave` tells the UI whether to offer Save or
 * Apply. Middleware covers only `/profile`, so this calls `getOwnerKey` itself.
 */
export async function GET(request: NextRequest) {
  const tableKey = tableKeyOf(request)

  try {
    const ownerKey = await getOwnerKey()
    const saved = ownerKey ? await selectColumnConfig(ownerKey, tableKey) : null

    return NextResponse.json({
      tableKey,
      columns: mergeColumnConfig(saved, CATALOGS[tableKey]),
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
  const tableKey = tableKeyOf(request)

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
  const columns = mergeColumnConfig(parsed, CATALOGS[tableKey])

  try {
    await upsertColumnConfig(ownerKey, tableKey, columns)
    return NextResponse.json({ tableKey, columns, saved: true, canSave: true })
  } catch (error) {
    console.error('PUT /api/table-preferences failed', error)
    return NextResponse.json(
      { error: 'Could not save your column layout.' },
      { status: 500 }
    )
  }
}
