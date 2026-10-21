'use client'

import { useEffect } from 'react'
import { Container, Text } from '@/components/common'
import { useArtists } from '@/hooks/use-artists'

/**
 * Placeholder read path: fetches a page of artists and logs it.
 *
 * This stands in for the AG Grid dashboard, proving the whole chain --
 * Neon -> selectTopArtists -> /api/artists -> useArtists -> here -- before any
 * grid is wired up, so a connection or data-shape problem cannot hide behind
 * grid configuration.
 */
const HomePage = () => {
  const { data, isLoading, error } = useArtists()

  useEffect(() => {
    if (data) console.info('/api/artists', data)
  }, [data])

  return (
    <Container title="Spotify History">
      {isLoading && <Text>Loading artists...</Text>}

      {error && <Text variant="error">{error.message}</Text>}

      {data && (
        <div className="flex flex-col gap-2">
          <Text>
            {data.rows.length} of {data.total.toLocaleString()} artists — full
            payload logged to the browser console.
          </Text>
          <ol className="list-decimal pl-6 flex flex-col gap-1">
            {data.rows.slice(0, 10).map(artist => (
              <li key={artist.artistId}>
                <Text>
                  {artist.name} — {artist.listeners?.toLocaleString() ?? '—'}{' '}
                  listeners, {artist.playcount?.toLocaleString() ?? '—'} plays
                </Text>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Container>
  )
}

export default HomePage
