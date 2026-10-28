import 'server-only'
import { getSql } from './db'

/** `do nothing`, so a double click is 200 twice rather than a 23505. */
export const insertArtistFavorite = async (
  userId: string,
  artistId: string
): Promise<void> => {
  await getSql().query(
    `insert into artist_favorites (user_id, artist_id)
     values ($1, $2)
     on conflict (user_id, artist_id) do nothing`,
    [userId, artistId]
  )
}

export const deleteArtistFavorite = async (
  userId: string,
  artistId: string
): Promise<void> => {
  await getSql().query(
    'delete from artist_favorites where user_id = $1 and artist_id = $2',
    [userId, artistId]
  )
}
