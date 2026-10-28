/**
 * The saved-column-layout contract, shared by both sides of the wire. Free of
 * `server-only` because the route, the SQL module and the hook all need these
 * as values. Table-agnostic: the catalog is passed in.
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

export type ColumnCatalog = {
  readonly columns: readonly ColumnCatalogEntry[]
  /** Old id -> current id. Kept indefinitely; see `mergeColumnConfig`. */
  readonly renames: Readonly<Record<string, string>>
}

export type TableKey = 'artists'

export const TABLE_KEYS: readonly TableKey[] = ['artists']
export const DEFAULT_TABLE_KEY: TableKey = 'artists'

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

export const defaultColumnPrefs = (catalog: ColumnCatalog): ColumnPref[] =>
  catalog.columns.map(entry => ({
    id: entry.id,
    visible: entry.defaultVisible
  }))

/**
 * Reconciles a saved layout with the current catalog.
 *
 * TOTAL BY CONSTRUCTION: for any input the result holds every catalog id
 * exactly once, with at least one visible. That invariant is why `columnOrder`,
 * `columnVisibility`, the modal and `colSpan` need no defensive branches.
 *
 * Gained columns splice in beside their catalog neighbour rather than being
 * appended off the right edge; lost ones are dropped; renames are rewritten
 * first so they keep their position and visibility.
 */
export const mergeColumnConfig = (
  saved: readonly ColumnPref[] | null,
  catalog: ColumnCatalog
): ColumnPref[] => {
  if (!saved || saved.length === 0) return defaultColumnPrefs(catalog)

  const byId = new Map(catalog.columns.map(entry => [entry.id, entry]))
  const placed = new Set<string>()
  const merged: ColumnPref[] = []

  for (const pref of saved) {
    const id = catalog.renames[pref.id] ?? pref.id
    const entry = byId.get(id)
    if (!entry || placed.has(id)) continue

    placed.add(id)
    merged.push({ id, visible: entry.locked ? true : pref.visible })
  }

  // Nothing in common with the catalog -- no intent left to preserve.
  if (merged.length === 0) return defaultColumnPrefs(catalog)

  let anchorId: string | null = null

  for (const entry of catalog.columns) {
    if (placed.has(entry.id)) {
      anchorId = entry.id
      continue
    }

    const at =
      anchorId === null ? 0 : merged.findIndex(pref => pref.id === anchorId) + 1

    merged.splice(at, 0, { id: entry.id, visible: entry.defaultVisible })
    placed.add(entry.id)
    anchorId = entry.id
  }

  if (!merged.some(pref => pref.visible)) return defaultColumnPrefs(catalog)

  return merged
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
