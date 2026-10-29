import { useCallback, useRef, useState } from 'react'
import { stopKeyPropagation, stopPropagation } from './shared'
import type { Cell } from './shared'
import { useArtistTableContext } from '../../context'
import { useSaveArtistNote } from '@/hooks/use-artists'
import { NOTE_MAX_LENGTH } from '@/lib/artist-query'

export const NoteCell = (info: Cell) => {
  const { artistId, name, notes } = info.row.original
  const { ownerKey } = useArtistTableContext()
  const save = useSaveArtistNote(ownerKey)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  /**
   * A ref, not state: `blur()` fires `onBlur` synchronously, before React has
   * applied a state update, so a flag in state would still read false and the
   * cancel would save instead.
   */
  const cancelledRef = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleOpen = useCallback(() => {
    // Seeded here rather than from an effect on `notes`, so a background
    // refetch while the editor is open cannot clobber what is being typed.
    setDraft(notes ?? '')
    setEditing(true)
  }, [notes])

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) =>
      setDraft(event.target.value),
    []
  )

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      event.stopPropagation()
      if (event.key !== 'Escape') return
      cancelledRef.current = true
      // Blur rather than unmounting: one exit path, and the handler below is
      // the only place that decides save-versus-discard.
      event.currentTarget.blur()
    },
    []
  )

  const handleBlur = useCallback(() => {
    setEditing(false)

    if (cancelledRef.current) {
      cancelledRef.current = false
      buttonRef.current?.focus()
      return
    }

    const body = draft.trim()
    if (body === (notes ?? '')) return

    save.mutate(
      { artistId, body },
      // The hook rolls the cache back on failure, so without this the cell
      // would snap to the old note and the typing would be gone.
      { onError: () => setEditing(true) }
    )
  }, [artistId, draft, notes, save])

  if (editing) {
    return (
      <div onClick={stopPropagation} onKeyDown={stopKeyPropagation}>
        <textarea
          autoFocus
          rows={2}
          value={draft}
          maxLength={NOTE_MAX_LENGTH}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          aria-label={`Note for ${name}`}
          className="w-64 rounded border-border-strong text-sm focus:border-primary focus:ring-primary"
        />
      </div>
    )
  }

  return (
    <div onClick={stopPropagation} onKeyDown={stopKeyPropagation}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleOpen}
        title={notes ?? undefined}
        aria-label={notes ? `Edit note for ${name}` : `Add a note for ${name}`}
        aria-busy={save.isPending}
        className={`block w-64 truncate rounded px-1 text-left text-sm ${
          save.isError
            ? 'text-danger ring-1 ring-danger'
            : 'text-body hover:bg-surface-hover'
        }`}
      >
        {notes || <span className="text-faint">Add a note</span>}
      </button>
    </div>
  )
}
