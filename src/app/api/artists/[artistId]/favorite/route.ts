import { NextResponse } from 'next/server'
import {
  deleteArtistFavorite,
  insertArtistFavorite
} from '@/lib/artist-favorites'
import { getOwnerKey } from '@/lib/owner'
import type { ArtistPatch } from '@/lib/artists'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ artistId: string }> }

/**
 * `23503` is foreign_key_violation -- only reachable from a hand-crafted
 * request, but a 404 reads better than a 500 that looks like our bug.
 */
const isUnknownArtist = (error: unknown) =>
  (error as { code?: string })?.code === '23503'

const write = async (
  request: Request,
  context: RouteContext,
  favorited: boolean
) => {
  const ownerKey = await getOwnerKey()
  if (!ownerKey) {
    return NextResponse.json(
      { error: 'Sign in to favorite artists.' },
      { status: 401 }
    )
  }

  const { artistId } = await context.params

  try {
    if (favorited) {
      await insertArtistFavorite(ownerKey, artistId)
    } else {
      await deleteArtistFavorite(ownerKey, artistId)
    }

    const patch: ArtistPatch = { artistId, favorited }
    return NextResponse.json(patch)
  } catch (error) {
    if (isUnknownArtist(error)) {
      return NextResponse.json(
        { error: 'That artist does not exist.' },
        { status: 404 }
      )
    }

    console.error(
      `${favorited ? 'PUT' : 'DELETE'} /api/artists/[artistId]/favorite failed`,
      error
    )
    return NextResponse.json(
      { error: 'Could not save that favorite.' },
      { status: 500 }
    )
  }
}

export const PUT = (request: Request, context: RouteContext) =>
  write(request, context, true)

export const DELETE = (request: Request, context: RouteContext) =>
  write(request, context, false)
