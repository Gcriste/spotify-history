import { Modal } from '@/components/common'
import { ARTIST_COLUMN_CATALOG } from '@/lib/artist-columns'
import type { ArtistRow } from '@/lib/artists'
import { formatValue } from './formatters'

type ArtistDetailModalProps = {
  artist: ArtistRow
  hiddenColumnIds: Set<string>
  onClose: () => void
}

export const ArtistDetailModal = ({
  artist,
  hiddenColumnIds,
  onClose
}: ArtistDetailModalProps) => {
  return (
    <Modal open onClose={onClose} size="large">
      <Modal.Title>{artist.name}</Modal.Title>
      <Modal.Body>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {ARTIST_COLUMN_CATALOG.filter(
            entry => !hiddenColumnIds.has(entry.id)
          ).map(entry => (
            <div key={entry.id} className="contents">
              <dt className="text-muted">{entry.label}</dt>
              <dd className="truncate text-foreground">
                {formatValue(artist[entry.id as keyof ArtistRow])}
              </dd>
            </div>
          ))}
        </dl>
      </Modal.Body>
    </Modal>
  )
}
