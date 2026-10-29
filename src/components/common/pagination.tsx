import { useCallback, useMemo } from 'react'
import Button from './button'
import Text from './text'
import Dropdown from './dropdown'

type PaginationProps = {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
  pageSize?: number
  onPageSizeChange?: (pageSize: number) => void
}

/** A page number to render, or a `...` standing in for a run of them. */
type PageItem = number | 'gap-start' | 'gap-end'

/** Pages shown either side of the current one. */
const WINDOW = 1

// Module scope: `react-perf` flags a fresh array or arrow as a prop, and
// Dropdown memoises its configs on `[options, optionToConfig]`.
const PAGE_SIZES = [10, 25, 50, 100]
const pageSizeToConfig = (size: number) => ({ id: size.toString() })

/**
 * Widest the strip ever gets: first, last, the window, and a page on each side
 * of it. Below this there is nothing to elide, so every page is listed and the
 * gaps would be lying about pages that do fit.
 */
const MAX_SLOTS = 2 * WINDOW + 5

/**
 * First page, last page, and a window around the current one.
 *
 * Listing every page was fine when nothing used this component; against the
 * artists table it would mean 201 buttons -- rebuilt on every render -- for a
 * strip nobody can scan anyway.
 *
 * The two gaps get distinct names rather than a shared 'gap' so React keys
 * stay stable without falling back to the array index.
 */
const buildPages = (currentPage: number, totalPages: number): PageItem[] => {
  if (totalPages <= MAX_SLOTS) {
    return Array.from({ length: Math.max(totalPages, 0) }, (_, i) => i + 1)
  }

  const start = Math.max(2, currentPage - WINDOW)
  const end = Math.min(totalPages - 1, currentPage + WINDOW)

  const items: PageItem[] = [1]
  if (start > 2) items.push('gap-start')
  for (let page = start; page <= end; page += 1) items.push(page)
  if (end < totalPages - 1) items.push('gap-end')
  items.push(totalPages)

  return items
}

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  pageSize,
  onPageSizeChange
}) => {
  const pages = useMemo(
    () => buildPages(currentPage, totalPages),
    [currentPage, totalPages]
  )

  const handlePageClick = useCallback(
    (page: number) => () => {
      if (page >= 1 && page <= totalPages) {
        onPageChange(page)
      }
    },
    [onPageChange, totalPages]
  )

  return (
    <div className="flex items-center grow w-full">
      <div className="flex items-center justify-center space-x-2 grow">
        <Button
          onClick={handlePageClick(currentPage - 1)}
          disabled={currentPage <= 1}
          variant="outline"
          aria-label="Previous page"
        >
          &lt;
        </Button>
        {pages.map(page =>
          typeof page === 'number' ? (
            <Button
              key={page}
              onClick={handlePageClick(page)}
              variant={page === currentPage ? 'primary' : 'outline'}
              aria-label={`Page ${page}`}
              aria-current={page === currentPage ? 'page' : undefined}
            >
              {page}
            </Button>
          ) : (
            <Text key={page} variant="caption" size="small">
              &hellip;
            </Text>
          )
        )}
        <Button
          onClick={handlePageClick(currentPage + 1)}
          disabled={currentPage >= totalPages}
          variant="outline"
          aria-label="Next page"
        >
          &gt;
        </Button>
      </div>
      {pageSize && onPageSizeChange && (
        <div className="self-end w-24">
          <Dropdown
            options={PAGE_SIZES}
            optionToConfig={pageSizeToConfig}
            value={pageSize}
            onChange={onPageSizeChange}
          />
        </div>
      )}
    </div>
  )
}

export default Pagination
