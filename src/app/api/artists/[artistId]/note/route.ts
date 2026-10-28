import { NextResponse } from 'next/server'
import { NOTE_MAX_LENGTH, upsertArtistNote } from '@/lib/artist-notes'
import { getOwnerKey } from '@/lib/owner'
import type { ArtistPatch } from '@/lib/artists'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ artistId: string }> }

const isUnknownArtist = (error: unknown) =>
  (error as { code?: string })?.code === '23503'

/** One verb for create, update and delete: the note is now this text. */
export async function PUT(request: Request, context: RouteContext) {
  const ownerKey = await getOwnerKey()
  if (!ownerKey) {
    return NextResponse.json(
      { error: 'Sign in to write notes.' },
      { status: 401 }
    )
  }

  const { artistId } = await context.params

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json(
      { error: 'Request body was not valid JSON.' },
      { status: 400 }
    )
  }

  const body =
    typeof payload === 'object' && payload !== null
      ? (payload as { body?: unknown }).body
      : undefined

  if (typeof body !== 'string' || body.length > NOTE_MAX_LENGTH) {
    return NextResponse.json(
      {
        error: `A note must be text, ${NOTE_MAX_LENGTH.toLocaleString()} characters or fewer.`
      },
      { status: 400 }
    )
  }

  try {
    const notes = await upsertArtistNote(ownerKey, artistId, body)
    const patch: ArtistPatch = { artistId, notes }
    return NextResponse.json(patch)
  } catch (error) {
    if (isUnknownArtist(error)) {
      return NextResponse.json(
        { error: 'That artist does not exist.' },
        { status: 404 }
      )
    }

    console.error('PUT /api/artists/[artistId]/note failed', error)
    return NextResponse.json(
      { error: 'Could not save that note.' },
      { status: 500 }
    )
  }
}
