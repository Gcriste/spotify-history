import { useCallback } from 'react'
import type { Cell } from './shared'
import { stopKeyPropagation, stopPropagation } from './shared'
import { FaRegStar, FaStar } from 'react-icons/fa'
import { useArtistTableContext } from '../../context'
import { useToggleArtistFavorite } from '@/hooks/use-artists'

export const FavoriteCell = (info: Cell) => {
  const { artistId, name, favorited } = info.row.original
  const { ownerKey, onFavoriteSettled } = useArtistTableContext()
  const toggle = useToggleArtistFavorite(ownerKey)

  const handleClick = useCallback(
    () =>
      toggle.mutate(
        { artistId, favorited: !favorited },
        { onSettled: onFavoriteSettled }
      ),
    [artistId, favorited, onFavoriteSettled, toggle]
  )

  return (
    <div onClick={stopPropagation} onKeyDown={stopKeyPropagation}>
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={favorited}
        aria-label={
          favorited
            ? `Remove ${name} from favorites`
            : `Add ${name} to favorites`
        }
        title={favorited ? 'Remove from favorites' : 'Add to favorites'}
        className={`rounded p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
          favorited
            ? 'text-primary hover:text-accent'
            : 'text-faint hover:text-primary'
        }`}
      >
        {favorited ? <FaStar aria-hidden /> : <FaRegStar aria-hidden />}
      </button>
    </div>
  )
}
