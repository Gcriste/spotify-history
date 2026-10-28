'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  restrictToParentElement,
  restrictToVerticalAxis
} from '@dnd-kit/modifiers'
import { FaGripVertical, FaTimes } from 'react-icons/fa'
import type { DragEndEvent } from '@dnd-kit/core'
import { Button, Modal, Text } from '@/components/common'
import {
  ARTIST_COLUMN_CATALOG,
  COLUMN_GROUPS,
  DEFAULT_ARTIST_COLUMN_PREFS,
  LOCKED_COLUMN_ID
} from '@/lib/artist-columns'
import { reorderVisible } from '@/lib/table-preferences-query'
import type { ColumnPref } from '@/lib/table-preferences-query'

const LABELS = new Map(
  ARTIST_COLUMN_CATALOG.map(e => [e.id as string, e.label])
)
const GROUPS = new Map(
  ARTIST_COLUMN_CATALOG.map(e => [e.id as string, e.group as string])
)

// Module scope: `useSensor` memoises on its options object, so a fresh literal
// would rebuild the sensor every render.
const MODIFIERS = [restrictToVerticalAxis, restrictToParentElement]
// Without a distance, a plain click on the handle starts and ends a drag and
// announces a pickup that never happened.
const POINTER_OPTIONS = { activationConstraint: { distance: 8 } }
const KEYBOARD_OPTIONS = { coordinateGetter: sortableKeyboardCoordinates }

const SCREEN_READER_INSTRUCTIONS = {
  draggable:
    'Press space to pick up this column, the arrow keys to move it, space to drop it, and escape to cancel.'
}

const HANDLE_CLASS =
  'cursor-grab touch-none rounded p-1 text-faint hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'
const ICON_BUTTON_CLASS =
  'rounded p-1 text-faint hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-primary'

type SortableRowProps = {
  id: string
  label: string
  position: number
  total: number
  locked: boolean
  onHide: (id: string) => void
}

const SortableRow = ({
  id,
  label,
  position,
  total,
  locked,
  onHide
}: SortableRowProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id, disabled: locked })

  const style = useMemo(
    () => ({ transform: CSS.Transform.toString(transform), transition }),
    [transform, transition]
  )

  const handleHide = useCallback(() => onHide(id), [id, onHide])

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded border bg-surface-hover px-2 py-1.5 ${
        isDragging ? 'z-10 border-primary shadow-md' : 'border-border'
      }`}
    >
      {locked ? (
        <span className="p-1 text-border-strong">
          <FaGripVertical aria-hidden className="h-3.5 w-3.5" />
        </span>
      ) : (
        // Spread, not named props: react-perf only inspects literal JSX
        // attribute values, and this keeps dnd-kit's role/tabIndex/aria
        // attributes together.
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Reorder ${label}, position ${position} of ${total}`}
          className={HANDLE_CLASS}
        >
          <FaGripVertical aria-hidden className="h-3.5 w-3.5" />
        </button>
      )}

      <span className="flex-1 truncate text-sm text-body">{label}</span>

      {locked ? (
        <Text variant="caption" size="small">
          Always shown
        </Text>
      ) : (
        <button
          type="button"
          onClick={handleHide}
          aria-label={`Hide ${label}`}
          className={ICON_BUTTON_CLASS}
        >
          <FaTimes aria-hidden className="h-3 w-3" />
        </button>
      )}
    </li>
  )
}

type CatalogRowProps = {
  id: string
  label: string
  checked: boolean
  locked: boolean
  onToggle: (id: string) => void
}

const CatalogRow = ({
  id,
  label,
  checked,
  locked,
  onToggle
}: CatalogRowProps) => {
  const handleChange = useCallback(() => onToggle(id), [id, onToggle])

  return (
    <label
      className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${
        locked
          ? 'text-faint'
          : 'cursor-pointer text-body hover:bg-surface-hover'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={locked}
        onChange={handleChange}
        className="h-4 w-4 rounded border-border-strong text-primary focus:ring-primary"
      />
      <span className="truncate">{label}</span>
    </label>
  )
}

type ColumnConfigModalProps = {
  columns: ColumnPref[]
  canSave: boolean
  saving: boolean
  error?: string
  /** Columns the current visitor cannot use -- omitted from both panes. */
  hiddenColumnIds: ReadonlySet<string>
  onApply: (columns: ColumnPref[]) => void
  onSave: (columns: ColumnPref[]) => Promise<unknown>
  onClose: () => void
}

const ColumnConfigModal = ({
  columns,
  canSave,
  saving,
  error,
  hiddenColumnIds,
  onApply,
  onSave,
  onClose
}: ColumnConfigModalProps) => {
  // Seeded once because the modal is conditionally mounted, so opening it is
  // always a fresh mount.
  const [draft, setDraft] = useState<ColumnPref[]>(columns)

  // dnd-kit mounts its aria-live node on document.body, which headlessui marks
  // inert -- so the handle's aria-describedby would point at a hidden node and
  // announce nothing. State, not a ref, because DndContext must re-render once
  // the node exists.
  const [liveRegion, setLiveRegion] = useState<HTMLElement | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_OPTIONS),
    useSensor(KeyboardSensor, KEYBOARD_OPTIONS)
  )

  const visible = useMemo(
    () => draft.filter(pref => pref.visible && !hiddenColumnIds.has(pref.id)),
    [draft, hiddenColumnIds]
  )
  const visibleIds = useMemo(() => visible.map(pref => pref.id), [visible])

  const handleToggle = useCallback((id: string) => {
    setDraft(prev =>
      prev.map(pref =>
        pref.id === id ? { id: pref.id, visible: !pref.visible } : pref
      )
    )
  }, [])

  const handleHide = useCallback((id: string) => {
    setDraft(prev =>
      prev.map(pref =>
        pref.id === id ? { id: pref.id, visible: false } : pref
      )
    )
  }, [])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return
    setDraft(prev => reorderVisible(prev, String(active.id), String(over.id)))
  }, [])

  const handleReset = useCallback(
    () => setDraft(DEFAULT_ARTIST_COLUMN_PREFS),
    []
  )

  const handleShowAll = useCallback(
    () =>
      setDraft(prev =>
        prev.map(pref => ({
          id: pref.id,
          // Masked columns keep whatever the owner last chose: "Show all"
          // should not change the layout they get back on sign-in.
          visible: hiddenColumnIds.has(pref.id) ? pref.visible : true
        }))
      ),
    [hiddenColumnIds]
  )

  // Must respect the lock, or the grid renders colSpan 0 and shows nothing.
  const handleHideAll = useCallback(
    () =>
      setDraft(prev =>
        prev.map(pref => ({
          id: pref.id,
          visible: pref.id === LOCKED_COLUMN_ID
        }))
      ),
    []
  )

  const handleSubmit = useCallback(async () => {
    onApply(draft)

    if (!canSave) {
      onClose()
      return
    }

    try {
      await onSave(draft)
      onClose()
    } catch {
      // Rendered from `error`; the modal stays open so the layout can be
      // retried without rebuilding it. The apply above is NOT rolled back.
    }
  }, [canSave, draft, onApply, onClose, onSave])

  const announcements = useMemo(() => {
    const labelOf = (id: string | number) =>
      LABELS.get(String(id)) ?? String(id)
    const indexOf = (id: string | number) => visibleIds.indexOf(String(id)) + 1

    return {
      onDragStart: ({ active }: { active: { id: string | number } }) =>
        `Picked up ${labelOf(active.id)}, position ${indexOf(active.id)} of ${visibleIds.length}.`,
      onDragOver: ({ over }: { over: { id: string | number } | null }) =>
        over
          ? `Moved to position ${indexOf(over.id)} of ${visibleIds.length}.`
          : undefined,
      onDragEnd: ({
        active,
        over
      }: {
        active: { id: string | number }
        over: { id: string | number } | null
      }) =>
        over
          ? `${labelOf(active.id)} dropped at position ${indexOf(over.id)} of ${visibleIds.length}.`
          : `${labelOf(active.id)} returned to its original position.`,
      onDragCancel: ({ active }: { active: { id: string | number } }) =>
        `Reordering cancelled. ${labelOf(active.id)} returned to its original position.`
    }
  }, [visibleIds])

  const accessibility = useMemo(
    () => ({
      announcements,
      screenReaderInstructions: SCREEN_READER_INSTRUCTIONS,
      container: liveRegion ?? undefined
    }),
    [announcements, liveRegion]
  )

  const byGroup = useMemo(
    () =>
      COLUMN_GROUPS.map(group => ({
        group,
        prefs: draft.filter(
          pref => GROUPS.get(pref.id) === group && !hiddenColumnIds.has(pref.id)
        )
      })).filter(section => section.prefs.length > 0),
    [draft, hiddenColumnIds]
  )

  return (
    <Modal open onClose={onClose} size="xlarge">
      <Modal.Title>Configure columns</Modal.Title>

      <Modal.Body className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <Text variant="subheading" size="small">
            Show columns
          </Text>
          <div className="mt-2 flex flex-col gap-3">
            {byGroup.map(section => (
              <div key={section.group}>
                <h3 className="sticky top-0 z-10 bg-surface py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {section.group}
                </h3>
                {section.prefs.map(pref => (
                  <CatalogRow
                    key={pref.id}
                    id={pref.id}
                    label={LABELS.get(pref.id) ?? pref.id}
                    checked={pref.visible}
                    locked={pref.id === LOCKED_COLUMN_ID}
                    onToggle={handleToggle}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Sticky so the order list stays in view while the catalog scrolls
            past it. One scroll container only -- nested ones fight dnd-kit's
            auto-scroll. */}
        <div className="sticky top-0 self-start" ref={setLiveRegion}>
          <Text variant="subheading" size="small">
            Order ({visible.length} shown)
          </Text>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={MODIFIERS}
            onDragEnd={handleDragEnd}
            accessibility={accessibility}
          >
            <SortableContext
              items={visibleIds}
              strategy={verticalListSortingStrategy}
            >
              <ul className="mt-2 flex flex-col gap-1">
                {visible.map((pref, index) => (
                  <SortableRow
                    key={pref.id}
                    id={pref.id}
                    label={LABELS.get(pref.id) ?? pref.id}
                    position={index + 1}
                    total={visible.length}
                    locked={pref.id === LOCKED_COLUMN_ID}
                    onHide={handleHide}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        </div>
      </Modal.Body>

      {(error || !canSave) && (
        <div className="border-t border-border px-5 pt-3">
          {error ? (
            <Text variant="error">{error}</Text>
          ) : (
            <Text variant="caption" size="small">
              Applies to this visit only.{' '}
              {/* New tab: a same-tab navigation would discard this draft. */}
              <a
                href="/login?next=/"
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-2"
              >
                Sign in
              </a>{' '}
              to keep this layout.
            </Text>
          )}
        </div>
      )}

      <Modal.Footer>
        <Button variant="ghost" size="small" onClick={handleReset}>
          Reset to defaults
        </Button>
        <Button variant="ghost" size="small" onClick={handleShowAll}>
          Show all
        </Button>
        <Button variant="ghost" size="small" onClick={handleHideAll}>
          Hide all
        </Button>
        <div className="flex-1" />
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={saving}>
          {saving ? 'Saving...' : canSave ? 'Save' : 'Apply'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default ColumnConfigModal
