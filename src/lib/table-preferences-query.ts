/**
 * The saved-column-layout wire format, shared by both sides. Free of
 * `server-only` because the route, the SQL module and the hook all need these
 * as values.
 *
 * Catalog-free on purpose: reconciling a stored layout against the artists
 * catalog lives in `./artist-columns`, beside the catalog it reads.
 */

export type ColumnPref = {
  id: string
  visible: boolean
}

export type ColumnCatalogEntry = {
  id: string
  label: string
  group: string
  defaultVisible: boolean
  numeric?: boolean
  sortable?: boolean
  /** Pinned first, never hidden, never dragged. Exactly one entry carries it. */
  locked?: boolean
  /**
   * Meaningless without an account. Stays in the catalog so `mergeColumnConfig`
   * remains total, but the grid forces it hidden and the modal omits it while
   * signed out.
   */
  signedInOnly?: boolean
}

/** Bumped only if a stored field changes MEANING. Catalog churn is the merge's job. */
export const CONFIG_VERSION = 1

const MAX_SAVED_COLUMNS = 200
const MAX_COLUMN_ID_LENGTH = 64

/**
 * Narrows an untrusted value to a column list, or `null`. Rejects rather than
 * falling back: a PUT that quietly dropped half the body would return 200 and
 * leave the user believing a layout was saved that was not.
 *
 * Validates shape, not membership -- checking ids against the catalog here
 * would reject every config written before a column was removed.
 */
export const parseColumnPrefs = (value: unknown): ColumnPref[] | null => {
  if (!Array.isArray(value)) return null
  if (value.length === 0 || value.length > MAX_SAVED_COLUMNS) return null

  const prefs: ColumnPref[] = []

  for (const item of value) {
    if (typeof item !== 'object' || item === null) return null

    const { id, visible } = item as { id?: unknown; visible?: unknown }
    if (typeof id !== 'string') return null
    if (id.length === 0 || id.length > MAX_COLUMN_ID_LENGTH) return null
    if (typeof visible !== 'boolean') return null

    prefs.push({ id, visible })
  }

  return prefs
}

/**
 * Moves `activeId` to where `overId` sits, within the visible subset, leaving
 * hidden columns parked in their absolute slots -- so re-showing one returns it
 * to where its owner put it instead of to the far right.
 */
export const reorderVisible = (
  prefs: readonly ColumnPref[],
  activeId: string,
  overId: string
): ColumnPref[] => {
  if (activeId === overId) return [...prefs]

  const slots: number[] = []
  const visible: ColumnPref[] = []

  prefs.forEach((pref, index) => {
    if (!pref.visible) return
    slots.push(index)
    visible.push(pref)
  })

  const from = visible.findIndex(pref => pref.id === activeId)
  const to = visible.findIndex(pref => pref.id === overId)
  if (from === -1 || to === -1) return [...prefs]

  const [moved] = visible.splice(from, 1)
  visible.splice(to, 0, moved)

  const next = [...prefs]
  slots.forEach((slot, index) => {
    next[slot] = visible[index]
  })

  return next
}
