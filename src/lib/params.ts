/**
 * Search-param coercion shared by the route handlers. Pure functions over
 * strings, so no `server-only` marker.
 */

/**
 * Parses a query param into a bounded integer, ignoring junk.
 *
 * The null/empty check has to come first: `Number(null)` and `Number('')` are
 * both `0`, not `NaN`, so an absent param would sail past `Number.isFinite`
 * and get clamped to `min` instead of falling back. That made a bare
 * `/api/artists` return one row rather than the default page.
 */
export const clampParam = (
  raw: string | null,
  fallback: number,
  min: number,
  max: number
): number => {
  if (raw === null || raw.trim() === '') return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(Math.max(Math.trunc(parsed), min), max)
}

/**
 * Resolves a query param against a whitelist.
 *
 * Anything unrecognised falls back silently rather than 400-ing, matching how
 * `clampParam` already treats junk -- and, for `sort`, the fallback is what
 * keeps a hand-crafted param out of the `order by` clause.
 */
export const parseEnum = <T extends string>(
  raw: string | null,
  allowed: readonly T[],
  fallback: T
): T => (allowed.includes(raw as T) ? (raw as T) : fallback)
