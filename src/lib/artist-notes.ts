import 'server-only'
import { getSql } from './db'

export { NOTE_MAX_LENGTH } from './artist-query'

/**
 * Writes the note and returns what is stored, or null when it was cleared.
 *
 * One function for create, update and delete because the client's concept is
 * "the note is now this text". A blank body deletes the row rather than
 * storing a blank, which the check constraint makes unrepresentable.
 */
export const upsertArtistNote = async (
  userId: string,
  artistId: string,
  body: string
): Promise<string | null> => {
  const sql = getSql()
  const trimmed = body.trim()

  if (!trimmed) {
    await sql.query(
      'delete from artist_notes where user_id = $1 and artist_id = $2',
      [userId, artistId]
    )
    return null
  }

  const rows = (await sql.query(
    `insert into artist_notes (user_id, artist_id, body)
     values ($1, $2, $3)
     on conflict (user_id, artist_id)
     do update set body = excluded.body, updated_at = now()
     returning body`,
    [userId, artistId, trimmed]
  )) as { body: string }[]

  return rows[0]?.body ?? null
}
