import {
  describe,
  expect,
  it
} from 'vitest';

import {
  TASK_VIEWS,
  TASK_PRIORITIES,
  TASK_SORT_OPTIONS,
  TASK_PAGE_SIZE,
  MAX_SEARCH_LENGTH,
  MAX_TASK_PAGE,
  normalizeTaskSearch,
  buildTaskFilters
} from '../../src/utils/taskFilters.js';

import {
  buildTaskQuery
} from '../../src/api/tasks.js';

describe('Task filter configuration', () => {
  it('defines the supported task views', () => {
    expect(TASK_VIEWS).toEqual([
      'All tasks',
      'To Do',
      'In Progress',
      'Completed',
      'Due today'
    ]);
  });

  it('defines the supported priorities', () => {
    expect(TASK_PRIORITIES).toEqual([
      'All priorities',
      'Low',
      'Medium',
      'High'
    ]);
  });

  it('defines the supported sorting options', () => {
    expect(Object.keys(TASK_SORT_OPTIONS)).toEqual([
      'newest',
      'oldest',
      'updated',
      'dueDate',
      'title',
      'priority'
    ]);
  });

  it('defines backend-compatible limits', () => {
    expect(TASK_PAGE_SIZE).toBe(20);
    expect(MAX_SEARCH_LENGTH).toBe(120);
    expect(MAX_TASK_PAGE).toBe(10000);
  });

  it('protects the filter configuration from mutation', () => {
    expect(Object.isFrozen(TASK_VIEWS)).toBe(true);
    expect(Object.isFrozen(TASK_PRIORITIES)).toBe(true);
    expect(Object.isFrozen(TASK_SORT_OPTIONS)).toBe(true);

    for (const option of Object.values(TASK_SORT_OPTIONS)) {
      expect(Object.isFrozen(option)).toBe(true);
    }
  });
});

describe('normalizeTaskSearch', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    [null, ''],
    [undefined, ''],
    ['  deployment  ', 'deployment'],
    ['Cloud Native', 'Cloud Native'],
    ['a\u0000b', 'ab'],
    ['  \u0000  ', ''],
    ['50% complete', '50% complete'],
    ['C++ & Docker', 'C++ & Docker'],
    [123, '123']
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeTaskSearch(input)).toBe(expected);
  });

  it('limits search terms to 120 characters', () => {
    expect(
      normalizeTaskSearch('a'.repeat(150))
    ).toBe('a'.repeat(120));
  });

  it('removes trailing whitespace after truncation', () => {
    expect(
      normalizeTaskSearch(
        'a'.repeat(119) + ' ' + 'b'
      )
    ).toBe('a'.repeat(119));
  });
});

describe('buildTaskFilters - defaults', () => {
  it('returns the default backend query', () => {
    expect(buildTaskFilters()).toEqual({
      sortBy: 'createdAt',
      sortOrder: 'desc',
      page: 1,
      limit: 20
    });
  });

  it('omits optional filters when not selected', () => {
    const filters = buildTaskFilters({
      projectId: null,
      view: 'All tasks',
      priority: 'All priorities',
      search: ''
    });

    expect(filters).not.toHaveProperty('projectId');
    expect(filters).not.toHaveProperty('status');
    expect(filters).not.toHaveProperty('priority');
    expect(filters).not.toHaveProperty('search');
    expect(filters).not.toHaveProperty('dueDate');
  });
});

describe('buildTaskFilters - status and due date', () => {
  it.each([
    'To Do',
    'In Progress',
    'Completed'
  ])('maps the %s view to a status filter', view => {
    expect(
      buildTaskFilters({ view }).status
    ).toBe(view);
  });

  it('omits status for the All tasks view', () => {
    expect(
      buildTaskFilters({ view: 'All tasks' })
    ).not.toHaveProperty('status');
  });

  it('omits an unsupported status filter', () => {
    expect(
      buildTaskFilters({ view: 'Unknown' })
    ).not.toHaveProperty('status');
  });

  it('maps Due today to a calendar date filter', () => {
    const filters = buildTaskFilters({
      view: 'Due today',
      today: '2026-12-26'
    });

    expect(filters.dueDate).toBe('2026-12-26');
    expect(filters).not.toHaveProperty('status');
  });

  it('requires a date for the Due today view', () => {
    expect(() =>
      buildTaskFilters({ view: 'Due today' })
    ).toThrow('A calendar date is required');
  });

  it('does not apply a date to other views', () => {
    expect(
      buildTaskFilters({
        view: 'Completed',
        today: '2026-12-26'
      })
    ).not.toHaveProperty('dueDate');
  });
});

describe('buildTaskFilters - priority', () => {
  it.each([
    'Low',
    'Medium',
    'High'
  ])('maps the %s priority', priority => {
    expect(
      buildTaskFilters({ priority }).priority
    ).toBe(priority);
  });

  it.each([
    'All priorities',
    'Unknown',
    '',
    null
  ])('omits the unsupported priority %j', priority => {
    expect(
      buildTaskFilters({ priority })
    ).not.toHaveProperty('priority');
  });
});

describe('buildTaskFilters - sorting', () => {
  it.each([
    ['newest', 'createdAt', 'desc'],
    ['oldest', 'createdAt', 'asc'],
    ['updated', 'updatedAt', 'desc'],
    ['dueDate', 'dueDate', 'asc'],
    ['title', 'title', 'asc'],
    ['priority', 'priority', 'desc']
  ])(
    'maps %s to %s %s',
    (sort, sortBy, sortOrder) => {
      expect(buildTaskFilters({ sort })).toMatchObject({
        sortBy,
        sortOrder
      });
    }
  );

  it.each([
    'unknown',
    'constructor',
    '__proto__',
    'toString',
    null
  ])('uses default sorting for %j', sort => {
    expect(buildTaskFilters({ sort })).toMatchObject({
      sortBy: 'createdAt',
      sortOrder: 'desc'
    });
  });
});

describe('buildTaskFilters - project IDs', () => {
  it.each([
    1,
    11,
    2147483647
  ])('accepts project ID %j', projectId => {
    expect(
      buildTaskFilters({ projectId }).projectId
    ).toBe(projectId);
  });

  it.each([
    0,
    -1,
    1.5,
    '11',
    null,
    undefined,
    2147483648,
    NaN,
    Infinity
  ])('omits invalid project ID %j', projectId => {
    expect(
      buildTaskFilters({ projectId })
    ).not.toHaveProperty('projectId');
  });
});

describe('buildTaskFilters - pagination', () => {
  it.each([
    1,
    2,
    10000
  ])('accepts page %j', page => {
    expect(
      buildTaskFilters({ page }).page
    ).toBe(page);
  });

  it.each([
    0,
    -1,
    1.5,
    '2',
    10001,
    null,
    NaN,
    Infinity
  ])('defaults invalid page %j to 1', page => {
    expect(
      buildTaskFilters({ page }).page
    ).toBe(1);
  });

  it.each([
    1,
    20,
    50,
    100
  ])('accepts page size %j', limit => {
    expect(
      buildTaskFilters({ limit }).limit
    ).toBe(limit);
  });

  it.each([
    0,
    -1,
    1.5,
    '20',
    101,
    null,
    NaN,
    Infinity
  ])('defaults invalid page size %j to 20', limit => {
    expect(
      buildTaskFilters({ limit }).limit
    ).toBe(20);
  });
});

describe('buildTaskFilters - search', () => {
  it('normalizes search before building the query', () => {
    expect(
      buildTaskFilters({
        search: '  deployment  '
      }).search
    ).toBe('deployment');
  });

  it('omits whitespace-only search terms', () => {
    expect(
      buildTaskFilters({ search: '   ' })
    ).not.toHaveProperty('search');
  });

  it('preserves meaningful special characters', () => {
    expect(
      buildTaskFilters({
        search: 'C++ & Docker'
      }).search
    ).toBe('C++ & Docker');
  });
});

describe('Task filter API compatibility', () => {
  it('combines all selected filters', () => {
    expect(buildTaskFilters({
      projectId: 11,
      view: 'In Progress',
      priority: 'High',
      search: ' deployment ',
      sort: 'priority',
      page: 2,
      limit: 20
    })).toEqual({
      projectId: 11,
      status: 'In Progress',
      priority: 'High',
      search: 'deployment',
      sortBy: 'priority',
      sortOrder: 'desc',
      page: 2,
      limit: 20
    });
  });

  it('generates a backend-compatible query string', () => {
    const filters = buildTaskFilters({
      projectId: 11,
      view: 'In Progress',
      priority: 'High',
      search: 'deployment',
      sort: 'priority',
      page: 2
    });

    expect(buildTaskQuery(filters)).toBe(
      'projectId=11&status=In+Progress' +
      '&priority=High&search=deployment' +
      '&sortBy=priority&sortOrder=desc' +
      '&page=2&limit=20'
    );
  });

  it('correctly encodes special search characters', () => {
    const query = buildTaskQuery(
      buildTaskFilters({
        search: 'C++ & Docker'
      })
    );

    const params = new URLSearchParams(query);

    expect(params.get('search')).toBe('C++ & Docker');
    expect(query).toContain('C%2B%2B+%26+Docker');
  });

  it('combines due date and project filters', () => {
    const query = buildTaskQuery(
      buildTaskFilters({
        projectId: 11,
        view: 'Due today',
        today: '2026-12-26',
        priority: 'High'
      })
    );

    const params = new URLSearchParams(query);

    expect(params.get('projectId')).toBe('11');
    expect(params.get('dueDate')).toBe('2026-12-26');
    expect(params.get('priority')).toBe('High');
    expect(params.has('status')).toBe(false);
  });

  it('does not modify the original filter selections', () => {
    const selections = Object.freeze({
      projectId: 11,
      search: '  Docker  ',
      priority: 'High',
      page: 2
    });

    const filters = buildTaskFilters(selections);

    expect(filters.search).toBe('Docker');
    expect(selections.search).toBe('  Docker  ');
    expect(selections.page).toBe(2);
  });
});
