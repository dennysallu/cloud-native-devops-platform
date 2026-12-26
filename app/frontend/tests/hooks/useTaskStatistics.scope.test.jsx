import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  act,
  renderHook,
  waitFor
} from '@testing-library/react';

import {
  useTaskStatistics
} from '../../src/hooks/useTaskStatistics.js';

const today = '2026-12-26';

const workspaceCounts = {
  total: 100,
  toDo: 45,
  inProgress: 25,
  completed: 30,
  dueToday: 8,
  completionPercentage: 30
};

const personalCounts = {
  total: 20,
  toDo: 10,
  inProgress: 4,
  completed: 6,
  dueToday: 3,
  completionPercentage: 30
};

const engineeringCounts = {
  total: 80,
  toDo: 35,
  inProgress: 21,
  completed: 24,
  dueToday: 5,
  completionPercentage: 30
};

function getCount(params) {
  const projectId = params.get('projectId');
  const status = params.get('status');
  const dueDate = params.get('dueDate');

  const counts = projectId === '11'
    ? personalCounts
    : projectId === '12'
      ? engineeringCounts
      : workspaceCounts;

  if (dueDate) {
    if (status === 'To Do') {
      return projectId === '11'
        ? 2
        : projectId === '12'
          ? 3
          : 5;
    }

    if (status === 'In Progress') {
      return projectId === '11'
        ? 1
        : projectId === '12'
          ? 2
          : 3;
    }

    return 0;
  }

  switch (status) {
    case 'To Do':
      return counts.toDo;

    case 'In Progress':
      return counts.inProgress;

    case 'Completed':
      return counts.completed;

    default:
      return counts.total;
  }
}

function mockResponse(total) {
  return new Response(
    JSON.stringify({
      data: [],
      pagination: {
        page: 1,
        limit: 1,
        total,
        totalPages: total
      }
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json'
      }
    }
  );
}

function useStatisticsScopes({
  projectId = null,
  date = today,
  search = '',
  page = 1,
  priority = 'All priorities',
  status = 'All tasks',
  sort = 'newest'
} = {}) {
  const workspaceStats = useTaskStatistics({
    projectId: null,
    today: date
  });

  const projectStats = useTaskStatistics({
    projectId,
    today: date,
    enabled: projectId !== null
  });

  return {
    workspaceStats,
    projectStats,
    dashboardStats: projectId === null
      ? workspaceStats
      : projectStats,
    search,
    page,
    priority,
    status,
    sort
  };
}

function requests() {
  return globalThis.fetch.mock.calls.map(
    ([path]) => new URL(
      path,
      'http://localhost'
    ).searchParams
  );
}

function workspaceRequests() {
  return requests().filter(
    params => !params.has('projectId')
  );
}

function projectRequests(projectId) {
  return requests().filter(
    params =>
      params.get('projectId') === String(projectId)
  );
}

async function loadWorkspace() {
  const hook = renderHook(
    props => useStatisticsScopes(props),
    {
      initialProps: {
        projectId: null
      }
    }
  );

  await waitFor(() => {
    expect(
      hook.result.current.workspaceStats.dataCurrent
    ).toBe(true);
  });

  return hook;
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async path => {
      const url = new URL(
        path,
        'http://localhost'
      );

      return mockResponse(
        getCount(url.searchParams)
      );
    })
  );
});

describe('Statistics scope coordination', () => {
  it('retrieves only six statistics requests on workspace load', async () => {
    const { result } = await loadWorkspace();

    expect(requests()).toHaveLength(6);
    expect(workspaceRequests()).toHaveLength(6);

    expect(
      result.current.dashboardStats.statistics
    ).toEqual(workspaceCounts);
  });

  it('does not retrieve statistics for the disabled project scope', async () => {
    const { result } = await loadWorkspace();

    expect(
      result.current.projectStats.statistics
    ).toBeNull();

    expect(
      result.current.projectStats.loading
    ).toBe(false);

    expect(
      result.current.projectStats.dataCurrent
    ).toBe(false);

    expect(
      result.current.projectStats.error
    ).toBeNull();

    expect(requests()).toHaveLength(6);
  });

  it('uses minimal pagination for all statistics requests', async () => {
    await loadWorkspace();

    for (const params of requests()) {
      expect(params.get('page')).toBe('1');
      expect(params.get('limit')).toBe('1');
    }
  });

  it('retrieves Personal project statistics without reloading workspace statistics', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    expect(workspaceRequests()).toHaveLength(6);
    expect(projectRequests(11)).toHaveLength(6);
    expect(requests()).toHaveLength(12);

    expect(
      result.current.workspaceStats.statistics
    ).toEqual(workspaceCounts);

    expect(
      result.current.dashboardStats.statistics
    ).toEqual(personalCounts);
  });

  it('retrieves fresh statistics when switching projects', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.dashboardStats.statistics
      ).toEqual(personalCounts);
    });

    rerender({
      projectId: 12
    });

    await waitFor(() => {
      expect(
        result.current.dashboardStats.statistics
      ).toEqual(engineeringCounts);
    });

    expect(workspaceRequests()).toHaveLength(6);
    expect(projectRequests(11)).toHaveLength(6);
    expect(projectRequests(12)).toHaveLength(6);
    expect(requests()).toHaveLength(18);
  });

  it('reuses workspace statistics when returning from a project', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    rerender({
      projectId: null
    });

    expect(
      result.current.dashboardStats.statistics
    ).toEqual(workspaceCounts);

    expect(
      result.current.projectStats.statistics
    ).toBeNull();

    expect(requests()).toHaveLength(12);
  });

  it('retrieves fresh project statistics after reactivation', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    rerender({
      projectId: null
    });

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    expect(projectRequests(11)).toHaveLength(12);
    expect(workspaceRequests()).toHaveLength(6);
  });

  it.each([
    ['search', 'dashboard'],
    ['page', 2],
    ['priority', 'High'],
    ['status', 'Completed'],
    ['sort', 'oldest']
  ])('does not reload statistics when %s changes', async (key, value) => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: null,
      [key]: value
    });

    expect(
      result.current.dashboardStats.statistics
    ).toEqual(workspaceCounts);

    expect(requests()).toHaveLength(6);
  });

  it('does not send requests when refreshing a disabled project scope', async () => {
    const { result } = await loadWorkspace();

    await act(async () => {
      await result.current.projectStats.refreshStatistics();
    });

    expect(requests()).toHaveLength(6);
  });

  it('refreshes workspace statistics on demand', async () => {
    const { result } = await loadWorkspace();

    await act(async () => {
      await result.current.workspaceStats.refreshStatistics();
    });

    expect(workspaceRequests()).toHaveLength(12);

    expect(
      result.current.workspaceStats.statistics
    ).toEqual(workspaceCounts);
  });

  it('refreshes project statistics independently', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    await act(async () => {
      await result.current.projectStats.refreshStatistics();
    });

    expect(workspaceRequests()).toHaveLength(6);
    expect(projectRequests(11)).toHaveLength(12);
  });

  it('reloads enabled statistics scopes when the calendar date changes', async () => {
    const { result, rerender } = await loadWorkspace();

    rerender({
      projectId: 11
    });

    await waitFor(() => {
      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    rerender({
      projectId: 11,
      date: '2026-12-27'
    });

    await waitFor(() => {
      expect(
        result.current.workspaceStats.dataCurrent
      ).toBe(true);

      expect(
        result.current.projectStats.dataCurrent
      ).toBe(true);
    });

    expect(workspaceRequests()).toHaveLength(12);
    expect(projectRequests(11)).toHaveLength(12);

    const updatedDateRequests = requests().filter(
      params =>
        params.get('dueDate') === '2026-12-27'
    );

    expect(updatedDateRequests).toHaveLength(4);
  });
});
