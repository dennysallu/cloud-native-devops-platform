// Supported task navigation filters.
export const TASK_VIEWS = Object.freeze([
  'All tasks',
  'To Do',
  'In Progress',
  'Completed',
  'Due today'
]);

// Supported priority filters.
export const TASK_PRIORITIES = Object.freeze([
  'All priorities',
  'Low',
  'Medium',
  'High'
]);

// Map frontend sorting options to backend query parameters.
export const TASK_SORT_OPTIONS = Object.freeze({
  newest: Object.freeze({
    sortBy: 'createdAt',
    sortOrder: 'desc'
  }),

  oldest: Object.freeze({
    sortBy: 'createdAt',
    sortOrder: 'asc'
  }),

  updated: Object.freeze({
    sortBy: 'updatedAt',
    sortOrder: 'desc'
  }),

  dueDate: Object.freeze({
    sortBy: 'dueDate',
    sortOrder: 'asc'
  }),

  title: Object.freeze({
    sortBy: 'title',
    sortOrder: 'asc'
  }),

  priority: Object.freeze({
    sortBy: 'priority',
    sortOrder: 'desc'
  })
});

export const TASK_PAGE_SIZE = 20;

export const MAX_SEARCH_LENGTH = 120;

export const MAX_TASK_PAGE = 10000;

// Normalize search input before sending it to the API.
export function normalizeTaskSearch(value = '') {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, MAX_SEARCH_LENGTH)
    .trim();
}

// Convert frontend filter selections into API query parameters.
export function buildTaskFilters({
  projectId = null,
  view = 'All tasks',
  search = '',
  priority = 'All priorities',
  sort = 'newest',
  today,
  page = 1,
  limit = TASK_PAGE_SIZE
} = {}) {
  const sorting = Object.hasOwn(TASK_SORT_OPTIONS, sort)
    ? TASK_SORT_OPTIONS[sort]
    : TASK_SORT_OPTIONS.newest;

  const filters = {
    ...sorting,

    page: Number.isInteger(page) &&
      page > 0 &&
      page <= MAX_TASK_PAGE
      ? page
      : 1,

    limit: Number.isInteger(limit) &&
      limit > 0 &&
      limit <= 100
      ? limit
      : TASK_PAGE_SIZE
  };

  if (
    Number.isInteger(projectId) &&
    projectId > 0 &&
    projectId <= 2147483647
  ) {
    filters.projectId = projectId;
  }

  if (
    ['To Do', 'In Progress', 'Completed'].includes(view)
  ) {
    filters.status = view;
  }

  if (view === 'Due today') {
    if (!today) {
      throw new Error(
        'A calendar date is required for the Due today filter.'
      );
    }

    filters.dueDate = today;
  }

  if (['Low', 'Medium', 'High'].includes(priority)) {
    filters.priority = priority;
  }

  const normalizedSearch = normalizeTaskSearch(search);

  if (normalizedSearch) {
    filters.search = normalizedSearch;
  }

  return filters;
}
