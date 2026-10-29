import { createContext, useContext } from 'react'

type ArtistsTableContextValue = {
  ownerKey: string
  onFavoriteSettled: () => void
}

export const ArtistsTableContext = createContext<ArtistsTableContextValue>({
  ownerKey: '',
  onFavoriteSettled: () => undefined
})

export const useArtistTableContext = () => useContext(ArtistsTableContext)
