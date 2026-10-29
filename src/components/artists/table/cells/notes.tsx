import { useCallback, useRef, useState } from 'react'
import { stopKeyPropagation, stopPropagation } from './shared'
import type { Cell } from './shared'
import { useSaveArtistNote } from '@/hooks/use-artists'
import { NOTE_MAX_LENGTH } from '@/lib/artist-query'

export const NoteCell = (info: Cell) => {
  const { artistId, name, notes } = info.row.original
  const save = useSaveArtistNote()

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const cancelledRef = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleOpen = useCallback(() => {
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
      {
        onError: () => {
          setDraft(notes ?? '')
        }
      }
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
        className={`block w-64 truncate rounded px-1 text-left text-sm text-body hover:bg-surface-hover`}
      >
        {notes || <span className="text-faint">Add a note</span>}
      </button>
    </div>
  )
}
