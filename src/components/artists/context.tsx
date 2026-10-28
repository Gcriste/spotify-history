import { createContext, useContext } from 'react'

type ArtistsTableContextValue = {
  ownerKey: string
  onFavoriteSettled: () => void
}

/**
 * Cells take no props, so the owner arrives out of band. Context rather than
 * `table.options.meta`: augmenting `TableMeta` requires `interface`, which
 * `consistent-type-definitions` bans.
 */
export const ArtistsTableContext = createContext<ArtistsTableContextValue>({
  ownerKey: '',
  onFavoriteSettled: () => undefined
})

export const useArtistTableContext = () => useContext(ArtistsTableContext)
