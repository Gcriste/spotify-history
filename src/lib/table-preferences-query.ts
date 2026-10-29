/**
 * The saved-column-layout wire format, shared by both sides. Free of
 * `server-only` because the route, the SQL module and the hook all need these
 * as values.
 *
 * A layout is the chosen column ids in display order, and nothing else -- an
 * absent id is simply not shown. Catalog-free on purpose: reconciling a stored
 * layout against the artists catalog lives in `./artist-columns`, beside the
 * catalog it reads.
 */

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
   * Meaningless without an account: the grid forces it hidden and the modal
   * omits it while signed out. It stays in a signed-out visitor's draft
   * untouched, so signing back in returns the layout they chose.
   */
  signedInOnly?: boolean
}

/** Bumped only if a stored field changes MEANING. Catalog churn is the merge's job. */
export const CONFIG_VERSION = 2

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
export const parseColumnPrefs = (value: unknown): string[] | null => {
  if (!Array.isArray(value)) return null
  if (value.length === 0 || value.length > MAX_SAVED_COLUMNS) return null

  for (const id of value) {
    if (typeof id !== 'string') return null
    if (id.length === 0 || id.length > MAX_COLUMN_ID_LENGTH) return null
  }

  return [...(value as string[])]
}

/**
 * Moves `activeId` to where `overId` sits.
 *
 * Signed out, `ids` still carries the `signedInOnly` columns, which the modal
 * does not render -- but removing and reinserting leaves everything else in
 * relative order, so the rendered result is right either way. Only the masked
 * ids drift, and a signed-out visitor cannot save.
 */
export const reorderColumns = (
  ids: readonly string[],
  activeId: string,
  overId: string
): string[] => {
  const from = ids.indexOf(activeId)
  const to = ids.indexOf(overId)
  if (from === -1 || to === -1 || from === to) return [...ids]

  const next = [...ids]
  next.splice(to, 0, next.splice(from, 1)[0])

  return next
}
