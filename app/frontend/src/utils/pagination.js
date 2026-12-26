import {
  MAX_TASK_PAGE,
  TASK_PAGE_SIZE
} from './taskFilters.js';

// Return the number of pages that the API allows
// the frontend to navigate.
export function getNavigablePageCount(totalPages) {
  if (
    !Number.isSafeInteger(totalPages) ||
    totalPages <= 0
  ) {
    return 0;
  }

  return Math.min(totalPages, MAX_TASK_PAGE);
}

// Keep the selected page within the available range.
// Page 1 remains the default when no results exist.
export function clampTaskPage(page, totalPages) {
  const lastPage = Math.max(
    1,
    getNavigablePageCount(totalPages)
  );

  if (!Number.isSafeInteger(page)) {
    return 1;
  }

  return Math.min(
    Math.max(page, 1),
    lastPage
  );
}

// Calculate the displayed result range using
// pagination metadata and the actual returned records.
export function getPaginationRange(
  pagination = {},
  itemCount = 0
) {
  const {
    page = 1,
    limit = TASK_PAGE_SIZE,
    total = 0
  } = pagination;

  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > MAX_TASK_PAGE ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isSafeInteger(itemCount) ||
    itemCount < 1 ||
    total === 0
  ) {
    return { start: 0, end: 0 };
  }

  const offset = (page - 1) * limit;

  if (offset >= total) {
    return { start: 0, end: 0 };
  }

  return {
    start: offset + 1,
    end: Math.min(
      offset + itemCount,
      offset + limit,
      total
    )
  };
}

// Generate a compact list of page numbers.
// Always include the first page, last page,
// current page and adjacent pages.
export function buildPaginationItems(
  currentPage,
  totalPages
) {
  const pageCount = getNavigablePageCount(
    totalPages
  );

  if (pageCount === 0) {
    return [];
  }

  const page = clampTaskPage(
    currentPage,
    pageCount
  );

  if (pageCount <= 7) {
    return Array.from(
      { length: pageCount },
      (_, index) => index + 1
    );
  }

  const selected = new Set([
    1,
    pageCount
  ]);

  for (
    let candidate = Math.max(1, page - 1);
    candidate <= Math.min(pageCount, page + 1);
    candidate += 1
  ) {
    selected.add(candidate);
  }

  const pages = [...selected].sort(
    (a, b) => a - b
  );

  const items = [];

  for (const number of pages) {
    const previous = items.at(-1);

    if (
      typeof previous === 'number' &&
      number - previous > 1
    ) {
      if (number - previous === 2) {
        items.push(previous + 1);
      } else {
        items.push(
          `ellipsis-${previous}-${number}`
        );
      }
    }

    items.push(number);
  }

  return items;
}
