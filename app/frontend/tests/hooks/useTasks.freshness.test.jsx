import {
  afterEach,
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
  useTasks
} from '../../src/hooks/useTasks.js';

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return {
    promise,
    resolve,
    reject
  };
}

function task(id) {
  return {
    id,
    projectId: 11,
    projectName: 'Personal',
    title: `Test task ${id}`,
    description: '',
    priority: 'Medium',
    status: 'To Do',
    dueDate: null,
    createdAt: '2026-12-26T12:00:00.000Z',
    updatedAt: '2026-12-26T12:00:00.000Z'
  };
}

function response(page, ids = [page]) {
  return new Response(
    JSON.stringify({
      data: ids.map(task),
      pagination: {
        page,
        limit: 20,
        total: 60,
        totalPages: 3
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

function errorResponse() {
  return new Response(
    JSON.stringify({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Unable to load tasks'
      }
    }),
    {
      status: 500,
      headers: {
        'Content-Type': 'application/json'
      }
    }
  );
}

describe('useTasks - response freshness', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function loadInitialPage() {
    fetchMock.mockResolvedValueOnce(
      response(1)
    );

    const hook = renderHook(
      ({ filters }) => useTasks(filters),
      {
        initialProps: {
          filters: { page: 1 }
        }
      }
    );

    await waitFor(() => {
      expect(
        hook.result.current.dataCurrent
      ).toBe(true);
    });

    return hook;
  }

  it('marks initial data as not current while loading', () => {
    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    const { result } = renderHook(
      () => useTasks({ page: 1 })
    );

    expect(result.current.loading).toBe(true);

    expect(
      result.current.dataCurrent
    ).toBe(false);
  });

  it('marks a successful initial response as current', async () => {
    const { result } = await loadInitialPage();

    expect(result.current.initialized).toBe(true);

    expect(result.current.loading).toBe(false);

    expect(result.current.dataCurrent).toBe(true);

    expect(result.current.tasks[0].id).toBe(1);
  });

  it('invalidates previously loaded records when the page changes', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    rerender({
      filters: { page: 2 }
    });

    expect(result.current.dataCurrent).toBe(false);

    expect(result.current.tasks[0].id).toBe(1);

    expect(result.current.loading).toBe(true);
  });

  it('marks the newly requested page as current after success', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    rerender({
      filters: { page: 2 }
    });

    expect(result.current.dataCurrent).toBe(false);

    await act(async () => {
      pending.resolve(response(2));
    });

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);
    });

    expect(result.current.pagination.page).toBe(2);

    expect(result.current.tasks[0].id).toBe(2);
  });

  it.each([
    { search: 'dashboard' },
    { priority: 'High' },
    { status: 'Completed' },
    { projectId: 11 },
    { sortBy: 'title', sortOrder: 'asc' },
    { dueDate: '2026-12-26' },
    { limit: 10 }
  ])(
    'invalidates loaded data when filters change: %j',
    async filters => {
      const {
        result,
        rerender
      } = await loadInitialPage();

      const pending = deferred();

      fetchMock.mockReturnValueOnce(
        pending.promise
      );

      rerender({
        filters: {
          page: 1,
          ...filters
        }
      });

      expect(
        result.current.dataCurrent
      ).toBe(false);

      expect(result.current.loading).toBe(true);
    }
  );

  it('retains current data for an equivalent query', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const previousCalls = fetchMock.mock.calls.length;

    rerender({
      filters: { page: 1 }
    });

    expect(result.current.dataCurrent).toBe(true);

    expect(
      fetchMock.mock.calls.length
    ).toBe(previousCalls);
  });

  it('marks an initial failed request as not current', async () => {
    fetchMock.mockResolvedValueOnce(
      errorResponse()
    );

    const { result } = renderHook(
      () => useTasks({ page: 1 })
    );

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });

    expect(result.current.dataCurrent).toBe(false);

    expect(result.current.initialized).toBe(false);
  });

  it('does not mark retained records as current after a failed page request', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    fetchMock.mockResolvedValueOnce(
      errorResponse()
    );

    rerender({
      filters: { page: 2 }
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });

    expect(result.current.dataCurrent).toBe(false);

    expect(result.current.tasks[0].id).toBe(1);
  });

  it('restores freshness after a successful retry', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    fetchMock.mockResolvedValueOnce(
      errorResponse()
    );

    rerender({
      filters: { page: 2 }
    });

    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });

    expect(result.current.dataCurrent).toBe(false);

    fetchMock.mockResolvedValueOnce(
      response(2)
    );

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.dataCurrent).toBe(true);

    expect(result.current.error).toBeNull();

    expect(result.current.tasks[0].id).toBe(2);
  });

  it('invalidates freshness during a manual refresh', async () => {
    const { result } = await loadInitialPage();

    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    let refreshPromise;

    act(() => {
      refreshPromise = result.current.refreshTasks();
    });

    expect(result.current.loading).toBe(true);

    expect(result.current.dataCurrent).toBe(false);

    await act(async () => {
      pending.resolve(response(1, [10]));

      await refreshPromise;
    });

    expect(result.current.dataCurrent).toBe(true);

    expect(result.current.tasks[0].id).toBe(10);
  });

  it('treats a successful empty response as current', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          data: [],
          pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0
          }
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )
    );

    const { result } = renderHook(
      () => useTasks({ page: 1 })
    );

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);
    });

    expect(result.current.tasks).toEqual([]);

    expect(result.current.pagination.total).toBe(0);
  });

  it('aborts an obsolete request when the query changes', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const obsolete = deferred();

    fetchMock.mockReturnValueOnce(
      obsolete.promise
    );

    rerender({
      filters: { page: 2 }
    });

    const obsoleteSignal =
      fetchMock.mock.calls.at(-1)[1].signal;

    fetchMock.mockResolvedValueOnce(
      response(3)
    );

    rerender({
      filters: { page: 3 }
    });

    expect(obsoleteSignal.aborted).toBe(true);

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);
    });

    expect(result.current.pagination.page).toBe(3);
  });

  it('ignores a late response from an obsolete query', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const obsolete = deferred();

    fetchMock.mockReturnValueOnce(
      obsolete.promise
    );

    rerender({
      filters: { page: 2 }
    });

    fetchMock.mockResolvedValueOnce(
      response(3)
    );

    rerender({
      filters: { page: 3 }
    });

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);

      expect(result.current.tasks[0].id).toBe(3);
    });

    await act(async () => {
      obsolete.resolve(response(2));
    });

    expect(result.current.dataCurrent).toBe(true);

    expect(result.current.pagination.page).toBe(3);

    expect(result.current.tasks[0].id).toBe(3);
  });

  it('ignores a late failure from an obsolete query', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const obsolete = deferred();

    fetchMock.mockReturnValueOnce(
      obsolete.promise
    );

    rerender({
      filters: { page: 2 }
    });

    fetchMock.mockResolvedValueOnce(
      response(3)
    );

    rerender({
      filters: { page: 3 }
    });

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);
    });

    await act(async () => {
      obsolete.reject(
        new TypeError('Obsolete network failure')
      );
    });

    expect(result.current.dataCurrent).toBe(true);

    expect(result.current.error).toBeNull();

    expect(result.current.tasks[0].id).toBe(3);
  });

  it('protects freshness during rapid A-B-A query changes', async () => {
    const {
      result,
      rerender
    } = await loadInitialPage();

    const obsolete = deferred();

    const latest = deferred();

    fetchMock.mockReturnValueOnce(
      obsolete.promise
    );

    rerender({
      filters: { page: 2 }
    });

    fetchMock.mockReturnValueOnce(
      latest.promise
    );

    rerender({
      filters: { page: 1 }
    });

    expect(result.current.dataCurrent).toBe(false);

    await act(async () => {
      obsolete.resolve(response(2));
    });

    expect(result.current.dataCurrent).toBe(false);

    await act(async () => {
      latest.resolve(response(1, [100]));
    });

    await waitFor(() => {
      expect(result.current.dataCurrent).toBe(true);
    });

    expect(result.current.pagination.page).toBe(1);

    expect(result.current.tasks[0].id).toBe(100);
  });

  it('aborts an active request when the hook unmounts', () => {
    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    const { unmount } = renderHook(
      () => useTasks({ page: 1 })
    );

    const signal =
      fetchMock.mock.calls.at(-1)[1].signal;

    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });
});
