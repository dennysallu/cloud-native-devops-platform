import {
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

import {
  buildPaginationItems,
  clampTaskPage,
  getNavigablePageCount,
  getPaginationRange
} from '../utils/pagination.js';

export function TaskPagination({
  pagination = {},
  itemCount = 0,
  loading = false,
  disabled = false,
  onPageChange
}) {
  const {
    page = 1,
    total = 0,
    totalPages = 0
  } = pagination;

  const pageCount = getNavigablePageCount(
    totalPages
  );

  const currentPage = clampTaskPage(
    page,
    pageCount
  );

  const range = getPaginationRange(
    pagination,
    itemCount
  );

  const items = buildPaginationItems(
    currentPage,
    pageCount
  );

  const controlsDisabled =
    disabled ||
    loading ||
    pageCount <= 1 ||
    page !== currentPage;

  function changePage(nextPage) {
    if (
      controlsDisabled ||
      !Number.isInteger(nextPage) ||
      nextPage < 1 ||
      nextPage > pageCount ||
      nextPage === currentPage
    ) {
      return;
    }

    onPageChange?.(nextPage);
  }

  const resultText = loading
    ? 'Loading tasks...'
    : total === 0
      ? 'Showing 0 tasks'
      : range.start === 0
        ? `No tasks on this page (${total} matching)`
        : `Showing ${range.start}–${range.end} of ${total} tasks`;

  return (
    <div
      className="task-pagination"
      aria-busy={loading}
    >
      <div
        className="pagination-summary"
        role="status"
        aria-live="polite"
      >
        {resultText}
      </div>

      {pageCount > 1 && (
        <nav
          className="pagination-navigation"
          aria-label="Task pagination"
        >
          <button
            type="button"
            className="pagination-button pagination-direction"
            aria-label="Previous page"
            disabled={
              controlsDisabled ||
              currentPage <= 1
            }
            onClick={() =>
              changePage(currentPage - 1)
            }
          >
            <ChevronLeft
              size={16}
              aria-hidden="true"
            />
            <span>Previous</span>
          </button>

          <div className="pagination-pages">
            {items.map(item =>
              typeof item === 'number' ? (
                <button
                  key={item}
                  type="button"
                  className={
                    `pagination-button pagination-number ${
                      item === currentPage
                        ? 'pagination-active'
                        : ''
                    }`
                  }
                  aria-label={`Page ${item}`}
                  aria-current={
                    item === currentPage
                      ? 'page'
                      : undefined
                  }
                  disabled={
                    controlsDisabled ||
                    item === currentPage
                  }
                  onClick={() => changePage(item)}
                >
                  {item}
                </button>
              ) : (
                <span
                  key={item}
                  className="pagination-ellipsis"
                  aria-hidden="true"
                >
                  …
                </span>
              )
            )}
          </div>

          <button
            type="button"
            className="pagination-button pagination-direction"
            aria-label="Next page"
            disabled={
              controlsDisabled ||
              currentPage >= pageCount
            }
            onClick={() =>
              changePage(currentPage + 1)
            }
          >
            <span>Next</span>
            <ChevronRight
              size={16}
              aria-hidden="true"
            />
          </button>
        </nav>
      )}

      {totalPages > pageCount && (
        <p className="pagination-limit-note">
          Refine your filters to access more results.
          Navigation is limited to {pageCount} pages.
        </p>
      )}
    </div>
  );
}
