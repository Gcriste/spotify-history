import { useCallback, useEffect, useMemo, useReducer } from 'react'
import type { OnChangeFn, SortingState, Updater } from '@tanstack/react-table'
import debounce from 'lodash/debounce'
import { DEFAULT_LIMIT, DEFAULT_SORT } from '@/lib/artist-query'
import type { ArtistQuery, ArtistSortField } from '@/lib/artist-query'
import { SIGNED_IN_ONLY_COLUMN_IDS } from '@/lib/artist-columns'

const DEFAULT_SORTING: SortingState = [{ id: DEFAULT_SORT, desc: true }]

export type Mode = 'table' | 'chart'

type State = {
  sorting: SortingState
  pageIndex: number
  pageSize: number
  /** What is in the box; `search` is what has been sent. */
  searchInput: string
  search: string
  sortNotice: string
  mode: Mode
}

type Action =
  | { type: 'typeSearch'; value: string }
  | { type: 'commitSearch'; value: string }
  | { type: 'sort'; updater: Updater<SortingState> }
  | { type: 'page'; index: number }
  | { type: 'pageSize'; pageSize: number }
  | { type: 'resetSort'; notice: string }
  | { type: 'mode'; value: Mode }

const INITIAL: State = {
  sorting: DEFAULT_SORTING,
  pageIndex: 0,
  pageSize: DEFAULT_LIMIT,
  searchInput: '',
  search: '',
  sortNotice: '',
  mode: 'table'
}

/**
 * Every action that changes the ordering or the filter also zeroes `pageIndex`.
 * Keeping that here rather than at the call sites is the point of the reducer:
 * staying on page 7 through a re-sort shows an arbitrary slice of a
 * now-unrelated ordering, and it only takes one new caller forgetting the reset
 * to reintroduce that.
 */
const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'typeSearch':
      return { ...state, searchInput: action.value }
    case 'commitSearch':
      return { ...state, search: action.value, pageIndex: 0 }
    case 'sort':
      return {
        ...state,
        sorting:
          typeof action.updater === 'function'
            ? action.updater(state.sorting)
            : action.updater,
        pageIndex: 0,
        sortNotice: ''
      }
    case 'page':
      return { ...state, pageIndex: action.index }
    case 'pageSize':
      // The index is a multiple of the size, so changing the size silently
      // relocates it -- at 10 -> 100 on page 300 it lands past the last page.
      return { ...state, pageSize: action.pageSize, pageIndex: 0 }
    case 'resetSort':
      return {
        ...state,
        sorting: DEFAULT_SORTING,
        pageIndex: 0,
        sortNotice: action.notice
      }
    case 'mode':
      return {
        ...state,
        mode: action.value
      }
  }
}

export const useArtistQueryState = (isSignedIn: boolean) => {
  const [state, dispatch] = useReducer(reducer, INITIAL)
  const {
    sorting,
    pageIndex,
    pageSize,
    searchInput,
    search,
    sortNotice,
    mode
  } = state

  // lodash is already a dependency. Debouncing keeps a fast typist from firing
  // one query per keystroke.
  const commitSearch = useMemo(
    () =>
      debounce(
        (value: string) => dispatch({ type: 'commitSearch', value }),
        300
      ),
    []
  )

  useEffect(() => commitSearch.cancel, [commitSearch])

  const handleSearchChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      dispatch({ type: 'typeSearch', value: event.target.value })
      commitSearch(event.target.value)
    },
    [commitSearch]
  )

  const handleSortingChange = useCallback<OnChangeFn<SortingState>>(
    updater => dispatch({ type: 'sort', updater }),
    []
  )

  const handlePageChange = useCallback(
    (page: number) => dispatch({ type: 'page', index: page - 1 }),
    []
  )

  const handlePageSizeChange = useCallback(
    (pageSize: number) => dispatch({ type: 'pageSize', pageSize }),
    []
  )
  const resetSort = useCallback(
    (notice: string) => dispatch({ type: 'resetSort', notice }),
    []
  )

  const handleModeChange = useCallback(
    (mode: Mode) => dispatch({ type: 'mode', value: mode }),
    []
  )

  const activeSort = sorting[0]
  const sortIsSignedInOnly = SIGNED_IN_ONLY_COLUMN_IDS.has(activeSort?.id ?? '')

  /**
   * Signing out in an open tab leaves the sort pointing at a column with no
   * header. `enableSortingRemoval: false` means nothing on screen can clear
   * it, and the request still carries `sort=favorited`.
   */
  useEffect(() => {
    if (isSignedIn || !sortIsSignedInOnly) return
    resetSort('Sorting reset to Plays — favorites need an account.')
  }, [isSignedIn, resetSort, sortIsSignedInOnly])

  const query = useMemo<ArtistQuery>(
    () => ({
      limit: pageSize,
      offset: pageIndex * pageSize,
      sort: (activeSort?.id as ArtistSortField) ?? DEFAULT_SORT,
      direction: activeSort?.desc ? 'desc' : 'asc',
      search
    }),
    [activeSort?.desc, activeSort?.id, pageIndex, pageSize, search]
  )

  return {
    query,
    sorting,
    pageIndex,
    pageSize,
    searchInput,
    search,
    sortNotice,
    activeSortId: activeSort?.id,
    sortedByFavorite: activeSort?.id === 'favorited',
    mode,
    handleSearchChange,
    handleSortingChange,
    handlePageChange,
    handlePageSizeChange,
    resetSort,
    handleModeChange
  }
}
