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
  useTasks
} from '../../src/hooks/useTasks.js';

const sampleTask = {
  id: 9,
  projectId: 11,
  projectName: 'Personal',
  title: 'Explore the TaskFlow dashboard',
  description: 'Get familiar with your task manager.',
  priority: 'Medium',
  status: 'To Do',
  dueDate: null,
  createdAt: '2026-12-26T13:42:58.915Z',
  updatedAt: '2026-12-26T13:42:58.915Z'
};

let fetchMock;

function response(data, status = 200) {
  return new Response(
    status === 204 ? null : JSON.stringify(data),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'tasks-hook-test'
      }
    }
  );
}

function taskList(
  tasks = [sampleTask],
  pagination = {}
) {
  return {
    data: tasks,
    pagination: {
      page: 1,
      limit: 20,
      total: tasks.length,
      totalPages: tasks.length ? 1 : 0,
      ...pagination
    }
  };
}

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

function requestUrl(index = 0) {
  return new URL(
    fetchMock.mock.calls[index][0],
    'http://localhost'
  );
}

beforeEach(() => {
  fetchMock = vi.fn();

  vi.stubGlobal('fetch', fetchMock);
});

describe('useTasks - initial loading', () => {
  it('loads tasks and pagination on mount', async () => {
    const payload = taskList();

    fetchMock.mockResolvedValueOnce(
      response(payload)
    );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    expect(result.current.tasks).toEqual(
      payload.data
    );

    expect(result.current.pagination).toEqual(
      payload.pagination
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.mutating).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.mutationError).toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const url = requestUrl();

    expect(url.pathname).toBe('/api/tasks');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('limit')).toBe('20');
  });

  it('exposes loading state while a request is pending', async () => {
    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    const { result } = renderHook(
      () => useTasks()
    );

    expect(result.current.loading).toBe(true);
    expect(result.current.initialized).toBe(false);
    expect(result.current.tasks).toEqual([]);

    await act(async () => {
      pending.resolve(
        response(taskList())
      );
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.initialized).toBe(true);
  });

  it('initializes successfully with an empty task list', async () => {
    fetchMock.mockResolvedValueOnce(
      response(taskList([]))
    );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    expect(result.current.tasks).toEqual([]);
    expect(result.current.pagination.total).toBe(0);
    expect(result.current.pagination.totalPages).toBe(0);
    expect(result.current.error).toBeNull();
  });

  it('exposes an initial retrieval failure', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);
    expect(result.current.tasks).toEqual([]);
    expect(result.current.error.code).toBe(
      'NETWORK_ERROR'
    );

    expect(result.current.mutationError).toBeNull();
  });
});

describe('useTasks - filtering and pagination', () => {
  it('passes supported filters to the backend', async () => {
    fetchMock.mockResolvedValueOnce(
      response(taskList())
    );

    const { result } = renderHook(() =>
      useTasks({
        projectId: 11,
        status: 'To Do',
        priority: 'Medium',
        search: '  dashboard  ',
        dueDate: '2026-12-31',
        sortBy: 'title',
        sortOrder: 'asc',
        page: 2,
        limit: 10
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    const url = requestUrl();

    expect(
      Object.fromEntries(url.searchParams)
    ).toEqual({
      projectId: '11',
      status: 'To Do',
      priority: 'Medium',
      search: 'dashboard',
      dueDate: '2026-12-31',
      sortBy: 'title',
      sortOrder: 'asc',
      page: '2',
      limit: '10'
    });
  });

  it('preserves backend pagination metadata', async () => {
    const pagination = {
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3
    };

    fetchMock.mockResolvedValueOnce(
      response(taskList(
        [sampleTask],
        pagination
      ))
    );

    const { result } = renderHook(() =>
      useTasks({
        page: 2,
        limit: 10
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    expect(result.current.pagination).toEqual(
      pagination
    );
  });

  it('reloads tasks when the status filter changes', async () => {
    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response(taskList([completedTask]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: {
          status: 'To Do'
        }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    rerender({
      status: 'Completed'
    });

    await waitFor(() => {
      expect(result.current.tasks).toEqual(
        [completedTask]
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(
      requestUrl(1).searchParams.get('status')
    ).toBe('Completed');
  });

  it('reloads tasks when the page changes', async () => {
    const nextTask = {
      ...sampleTask,
      id: 10
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList(
          [sampleTask],
          {
            page: 1,
            limit: 1,
            total: 2,
            totalPages: 2
          }
        ))
      )
      .mockResolvedValueOnce(
        response(taskList(
          [nextTask],
          {
            page: 2,
            limit: 1,
            total: 2,
            totalPages: 2
          }
        ))
      );

    const { result, rerender } = renderHook(
      ({ page }) => useTasks({
        page,
        limit: 1
      }),
      {
        initialProps: {
          page: 1
        }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    rerender({
      page: 2
    });

    await waitFor(() => {
      expect(result.current.pagination.page).toBe(2);
    });

    expect(result.current.tasks).toEqual(
      [nextTask]
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(
      requestUrl(1).searchParams.get('page')
    ).toBe('2');
  });

  it('does not reload when equivalent filter objects are recreated', async () => {
    fetchMock.mockResolvedValueOnce(
      response(taskList())
    );

    const { result, rerender } = renderHook(
      ({ filters }) => useTasks(filters),
      {
        initialProps: {
          filters: {
            projectId: 11,
            status: 'To Do'
          }
        }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    rerender({
      filters: {
        status: 'To Do',
        projectId: 11
      }
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('omits empty and unsupported filters', async () => {
    fetchMock.mockResolvedValueOnce(
      response(taskList())
    );

    const { result } = renderHook(() =>
      useTasks({
        projectId: null,
        status: '',
        search: '   ',
        priority: undefined,
        unsupported: 'ignored'
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    expect(
      Object.fromEntries(
        requestUrl().searchParams
      )
    ).toEqual({
      page: '1',
      limit: '20'
    });
  });
});

describe('useTasks - refresh and cancellation', () => {
  it('refreshes the current filtered task list', async () => {
    const updatedTask = {
      ...sampleTask,
      title: 'Updated dashboard task'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(() =>
      useTasks({
        projectId: 11,
        status: 'To Do'
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.tasks).toEqual(
      [updatedTask]
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(requestUrl(1).search).toBe(
      requestUrl(0).search
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('cancels obsolete requests when filters change', async () => {
    const firstRequest = deferred();

    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockReturnValueOnce(
        firstRequest.promise
      )
      .mockResolvedValueOnce(
        response(taskList([completedTask]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: {
          status: 'To Do'
        }
      }
    );

    const firstSignal =
      fetchMock.mock.calls[0][1].signal;

    expect(firstSignal.aborted).toBe(false);

    rerender({
      status: 'Completed'
    });

    expect(firstSignal.aborted).toBe(true);

    await waitFor(() => {
      expect(result.current.tasks).toEqual(
        [completedTask]
      );
    });

    await act(async () => {
      firstRequest.resolve(
        response(taskList())
      );
    });

    expect(result.current.tasks).toEqual(
      [completedTask]
    );

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('ignores errors from obsolete requests', async () => {
    const firstRequest = deferred();

    fetchMock
      .mockReturnValueOnce(
        firstRequest.promise
      )
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: {
          status: 'To Do'
        }
      }
    );

    rerender({
      status: 'In Progress'
    });

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      firstRequest.reject(
        new TypeError('Obsolete network failure')
      );
    });

    expect(result.current.tasks).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('cancels an active read when refreshed again', async () => {
    const pendingRefresh = deferred();

    const updatedTask = {
      ...sampleTask,
      title: 'Latest task version'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockReturnValueOnce(
        pendingRefresh.promise
      )
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let firstRefresh;

    act(() => {
      firstRefresh =
        result.current.refreshTasks();
    });

    const refreshSignal =
      fetchMock.mock.calls[1][1].signal;

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(refreshSignal.aborted).toBe(true);

    await act(async () => {
      pendingRefresh.resolve(
        response(taskList())
      );

      await firstRefresh;
    });

    expect(result.current.tasks).toEqual(
      [updatedTask]
    );

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('recovers from an initial failure through refresh', async () => {
    fetchMock
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);
    expect(result.current.error.code).toBe(
      'NETWORK_ERROR'
    );

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.tasks).toEqual(
      [sampleTask]
    );

    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('preserves existing records after a refresh failure', async () => {
    const payload = taskList();

    fetchMock
      .mockResolvedValueOnce(
        response(payload)
      )
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.tasks).toEqual(
      payload.data
    );

    expect(result.current.pagination).toEqual(
      payload.pagination
    );

    expect(result.current.initialized).toBe(true);
    expect(result.current.loading).toBe(false);

    expect(result.current.error.code).toBe(
      'NETWORK_ERROR'
    );

    expect(result.current.mutationError).toBeNull();
  });

  it('clears retrieval errors without modifying records', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.error).not.toBeNull();

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();

    expect(result.current.tasks).toEqual(
      [sampleTask]
    );

    expect(result.current.initialized).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('cancels an active read when unmounted', async () => {
    const pending = deferred();

    fetchMock.mockReturnValueOnce(
      pending.promise
    );

    const { unmount } = renderHook(
      () => useTasks()
    );

    const signal =
      fetchMock.mock.calls[0][1].signal;

    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);

    await act(async () => {
      pending.resolve(
        response(taskList())
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('useTasks - successful mutations', () => {
  it('creates a task and reloads the server-confirmed list', async () => {
    const input = {
      projectId: 11,
      title: 'Deploy TaskFlow',
      description: 'Prepare the application deployment',
      priority: 'High',
      status: 'To Do',
      dueDate: null
    };

    const createdTask = {
      ...sampleTask,
      ...input,
      id: 12
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: createdTask }, 201)
      )
      .mockResolvedValueOnce(
        response(taskList([
          createdTask,
          sampleTask
        ]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let created;

    await act(async () => {
      created = await result.current.addTask(input);
    });

    expect(created).toEqual(createdTask);

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(2);
    expect(result.current.mutating).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.mutationError).toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[1][0]).toBe(
      '/api/tasks'
    );

    expect(fetchMock.mock.calls[1][1]).toEqual(
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(input)
      })
    );

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('keeps existing records unchanged while creation is pending', async () => {
    const pendingMutation = deferred();

    const input = {
      projectId: 11,
      title: 'Configure monitoring'
    };

    const createdTask = {
      ...sampleTask,
      ...input,
      id: 12
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockReturnValueOnce(
        pendingMutation.promise
      )
      .mockResolvedValueOnce(
        response(taskList([
          createdTask,
          sampleTask
        ]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.addTask(input);
    });

    expect(result.current.mutating).toBe(true);

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(1);

    await act(async () => {
      pendingMutation.resolve(
        response({ data: createdTask }, 201)
      );

      await mutation;
    });

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(2);
    expect(result.current.mutating).toBe(false);
  });

  it('updates a task and retrieves the latest record', async () => {
    const changes = {
      title: 'Updated dashboard task',
      priority: 'High'
    };

    const updatedTask = {
      ...sampleTask,
      ...changes
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: updatedTask })
      )
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let updated;

    await act(async () => {
      updated = await result.current.editTask(
        sampleTask.id,
        changes
      );
    });

    expect(updated).toEqual(updatedTask);

    expect(result.current.tasks).toEqual([
      updatedTask
    ]);

    expect(fetchMock.mock.calls[1][0]).toBe(
      '/api/tasks/9'
    );

    expect(fetchMock.mock.calls[1][1]).toEqual(
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify(changes)
      })
    );

    expect(result.current.pagination.total).toBe(1);
    expect(result.current.mutating).toBe(false);
  });

  it('removes a completed task from the To Do filtered list', async () => {
    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: completedTask })
      )
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result } = renderHook(() =>
      useTasks({
        status: 'To Do'
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let updated;

    await act(async () => {
      updated = await result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    expect(updated.status).toBe('Completed');
    expect(result.current.tasks).toEqual([]);
    expect(result.current.pagination.total).toBe(0);
    expect(result.current.pagination.totalPages).toBe(0);

    expect(
      requestUrl(2).searchParams.get('status')
    ).toBe('To Do');

    expect(result.current.mutationError).toBeNull();
  });

  it('removes a task moved to another project from the current project list', async () => {
    const movedTask = {
      ...sampleTask,
      projectId: 12,
      projectName: 'Engineering'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: movedTask })
      )
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result } = renderHook(() =>
      useTasks({
        projectId: 11
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let updated;

    await act(async () => {
      updated = await result.current.editTask(
        sampleTask.id,
        { projectId: 12 }
      );
    });

    expect(updated.projectId).toBe(12);
    expect(result.current.tasks).toEqual([]);
    expect(result.current.pagination.total).toBe(0);

    expect(
      requestUrl(2).searchParams.get('projectId')
    ).toBe('11');
  });

  it('deletes a task after HTTP 204 confirmation', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response(null, 204)
      )
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let deleted;

    await act(async () => {
      deleted = await result.current.removeTask(
        sampleTask.id
      );
    });

    expect(deleted).toBeNull();
    expect(result.current.tasks).toEqual([]);
    expect(result.current.pagination.total).toBe(0);
    expect(result.current.pagination.totalPages).toBe(0);

    expect(fetchMock.mock.calls[1][0]).toBe(
      '/api/tasks/9'
    );

    expect(fetchMock.mock.calls[1][1].method).toBe(
      'DELETE'
    );

    expect(result.current.mutating).toBe(false);
    expect(result.current.mutationError).toBeNull();
  });

  it('preserves active filters and pagination after a mutation', async () => {
    const updatedTask = {
      ...sampleTask,
      description: 'Updated task description'
    };

    const pagination = {
      page: 2,
      limit: 5,
      total: 8,
      totalPages: 2
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList(
          [sampleTask],
          pagination
        ))
      )
      .mockResolvedValueOnce(
        response({ data: updatedTask })
      )
      .mockResolvedValueOnce(
        response(taskList(
          [updatedTask],
          pagination
        ))
      );

    const { result } = renderHook(() =>
      useTasks({
        projectId: 11,
        priority: 'Medium',
        status: 'To Do',
        sortBy: 'title',
        sortOrder: 'asc',
        page: 2,
        limit: 5
      })
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await result.current.editTask(
        sampleTask.id,
        {
          description: 'Updated task description'
        }
      );
    });

    expect(requestUrl(2).search).toBe(
      requestUrl(0).search
    );

    expect(result.current.pagination).toEqual(
      pagination
    );

    expect(result.current.tasks).toEqual([
      updatedTask
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('reports a successful mutation separately from a failed list refresh', async () => {
    const createdTask = {
      ...sampleTask,
      id: 12,
      title: 'New task'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: createdTask }, 201)
      )
      .mockRejectedValueOnce(
        new TypeError('Refresh network failure')
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let created;

    await act(async () => {
      created = await result.current.addTask({
        projectId: 11,
        title: 'New task'
      });
    });

    expect(created).toEqual(createdTask);

    expect(result.current.mutationError).toBeNull();

    expect(result.current.error.code).toBe(
      'NETWORK_ERROR'
    );

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.mutating).toBe(false);
    expect(result.current.loading).toBe(false);

    fetchMock.mockResolvedValueOnce(
      response(taskList([
        createdTask,
        sampleTask
      ]))
    );

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(2);
    expect(result.current.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('useTasks - mutation error handling', () => {
  it('preserves existing records when task creation fails', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid task data'
          }
        }, 400)
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.addTask({
          projectId: 11,
          title: ''
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR'
      });
    });

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(1);
    expect(result.current.mutating).toBe(false);
    expect(result.current.error).toBeNull();

    expect(result.current.mutationError.code).toBe(
      'VALIDATION_ERROR'
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('preserves existing records when task editing fails', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({
          error: {
            code: 'PROJECT_NOT_FOUND',
            message: 'Project not found'
          }
        }, 404)
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.editTask(
          sampleTask.id,
          { projectId: 999 }
        )
      ).rejects.toMatchObject({
        status: 404,
        code: 'PROJECT_NOT_FOUND'
      });
    });

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.mutationError.code).toBe(
      'PROJECT_NOT_FOUND'
    );

    expect(result.current.error).toBeNull();
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('preserves existing records when deletion fails', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({
          error: {
            code: 'TASK_NOT_FOUND',
            message: 'Task not found'
          }
        }, 404)
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.removeTask(sampleTask.id)
      ).rejects.toMatchObject({
        status: 404,
        code: 'TASK_NOT_FOUND'
      });
    });

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(1);
    expect(result.current.mutating).toBe(false);

    expect(result.current.mutationError.code).toBe(
      'TASK_NOT_FOUND'
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('handles a network failure during a mutation', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.editTask(
          sampleTask.id,
          { status: 'Completed' }
        )
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR'
      });
    });

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.mutationError.code).toBe(
      'NETWORK_ERROR'
    );

    expect(result.current.error).toBeNull();
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('clears mutation errors without modifying task records', async () => {
    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      )
      .mockResolvedValueOnce(
        response(taskList())
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.removeTask(sampleTask.id)
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR'
      });
    });

    expect(result.current.mutationError).not.toBeNull();

    act(() => {
      result.current.clearMutationError();
    });

    expect(result.current.mutationError).toBeNull();

    expect(result.current.tasks).toEqual([
      sampleTask
    ]);

    expect(result.current.initialized).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    expect(fetchMock.mock.calls[2][1].method).toBe(
      'GET'
    );
  });

  it('allows a successful mutation after a previous failure', async () => {
    const updatedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Unable to update task'
          }
        }, 500)
      )
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: updatedTask })
      )
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.editTask(
          sampleTask.id,
          { status: 'Completed' }
        )
      ).rejects.toMatchObject({
        status: 500
      });
    });

    expect(result.current.mutationError).not.toBeNull();

    await act(async () => {
      await result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    expect(result.current.tasks).toEqual([
      updatedTask
    ]);

    expect(result.current.mutationError).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(5);

    expect(
      fetchMock.mock.calls.map(
        ([, options]) => options.method
      )
    ).toEqual([
      'GET',
      'PATCH',
      'GET',
      'PATCH',
      'GET'
    ]);
  });
});

describe('useTasks - mutation concurrency', () => {
  it('blocks mutations before initialization completes', async () => {
    const pendingRead = deferred();

    fetchMock.mockReturnValueOnce(
      pendingRead.promise
    );

    const { result } = renderHook(
      () => useTasks()
    );

    expect(result.current.initialized).toBe(false);

    let created;
    let updated;
    let deleted;

    await act(async () => {
      created = await result.current.addTask({
        projectId: 11,
        title: 'New task'
      });

      updated = await result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );

      deleted = await result.current.removeTask(
        sampleTask.id
      );
    });

    expect(created).toBeUndefined();
    expect(updated).toBeUndefined();
    expect(deleted).toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.mutating).toBe(false);

    await act(async () => {
      pendingRead.resolve(
        response(taskList())
      );
    });

    expect(result.current.initialized).toBe(true);
  });

  it('prevents simultaneous task mutations', async () => {
    const pendingMutation = deferred();

    const createdTask = {
      ...sampleTask,
      id: 12,
      title: 'New task'
    };

    fetchMock
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockReturnValueOnce(
        pendingMutation.promise
      )
      .mockResolvedValueOnce(
        response(taskList([
          createdTask,
          sampleTask
        ]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let firstMutation;

    act(() => {
      firstMutation = result.current.addTask({
        projectId: 11,
        title: 'New task'
      });
    });

    expect(result.current.mutating).toBe(true);

    let duplicate;
    let updated;
    let deleted;

    await act(async () => {
      duplicate = await result.current.addTask({
        projectId: 11,
        title: 'Duplicate task'
      });

      updated = await result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );

      deleted = await result.current.removeTask(
        sampleTask.id
      );
    });

    expect(duplicate).toBeUndefined();
    expect(updated).toBeUndefined();
    expect(deleted).toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      pendingMutation.resolve(
        response({ data: createdTask }, 201)
      );

      await firstMutation;
    });

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('blocks mutations after an initial retrieval failure', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);

    let created;

    await act(async () => {
      created = await result.current.addTask({
        projectId: 11,
        title: 'New task'
      });
    });

    expect(created).toBeUndefined();
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('allows mutations after successful initialization recovery', async () => {
    const createdTask = {
      ...sampleTask,
      id: 12,
      title: 'New task'
    };

    fetchMock
      .mockRejectedValueOnce(
        new TypeError('Network unavailable')
      )
      .mockResolvedValueOnce(
        response(taskList())
      )
      .mockResolvedValueOnce(
        response({ data: createdTask }, 201)
      )
      .mockResolvedValueOnce(
        response(taskList([
          createdTask,
          sampleTask
        ]))
      );

    const { result } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);

    await act(async () => {
      await result.current.refreshTasks();
    });

    expect(result.current.initialized).toBe(true);

    await act(async () => {
      await result.current.addTask({
        projectId: 11,
        title: 'New task'
      });
    });

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(2);
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});

describe('useTasks - advanced concurrency and lifecycle', () => {
  it('blocks manual refresh during an active mutation', async () => {
    const pendingMutation = deferred();

    const updatedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockReturnValueOnce(pendingMutation.promise)
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(() => useTasks());

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    let refresh;

    await act(async () => {
      refresh = await result.current.refreshTasks();
    });

    expect(refresh).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      pendingMutation.resolve(
        response({ data: updatedTask })
      );

      await mutation;
    });

    expect(result.current.tasks).toEqual([updatedTask]);
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('cancels an active read when a mutation begins', async () => {
    const pendingRead = deferred();

    const updatedTask = {
      ...sampleTask,
      title: 'Updated task'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockReturnValueOnce(pendingRead.promise)
      .mockResolvedValueOnce(
        response({ data: updatedTask })
      )
      .mockResolvedValueOnce(
        response(taskList([updatedTask]))
      );

    const { result } = renderHook(() => useTasks());

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let refresh;

    act(() => {
      refresh = result.current.refreshTasks();
    });

    const readSignal =
      fetchMock.mock.calls[1][1].signal;

    await act(async () => {
      await result.current.editTask(
        sampleTask.id,
        { title: 'Updated task' }
      );
    });

    expect(readSignal.aborted).toBe(true);

    await act(async () => {
      pendingRead.resolve(response(taskList()));
      await refresh;
    });

    expect(result.current.tasks).toEqual([updatedTask]);
    expect(result.current.loading).toBe(false);
    expect(result.current.mutating).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('uses the latest filters when they change during a pending mutation', async () => {
    const pendingMutation = deferred();

    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockReturnValueOnce(pendingMutation.promise)
      .mockResolvedValueOnce(
        response(taskList([completedTask]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: { status: 'To Do' }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    rerender({ status: 'Completed' });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      pendingMutation.resolve(
        response({ data: completedTask })
      );

      await mutation;
    });

    expect(
      requestUrl(2).searchParams.get('status')
    ).toBe('Completed');

    expect(result.current.tasks).toEqual([completedTask]);
    expect(result.current.mutating).toBe(false);
  });

  it('retrieves the latest filters when they change during post-mutation refresh', async () => {
    const pendingRefresh = deferred();

    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockResolvedValueOnce(
        response({ data: completedTask })
      )
      .mockReturnValueOnce(pendingRefresh.promise)
      .mockResolvedValueOnce(
        response(taskList([completedTask]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: { status: 'To Do' }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const obsoleteSignal =
      fetchMock.mock.calls[2][1].signal;

    rerender({ status: 'Completed' });

    await act(async () => {
      pendingRefresh.resolve(
        response(taskList([]))
      );

      await mutation;
    });

    expect(obsoleteSignal.aborted).toBe(true);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(result.current.tasks).toEqual([completedTask]);
      expect(result.current.loading).toBe(false);
    });

    expect(
      requestUrl(3).searchParams.get('status')
    ).toBe('Completed');

    expect(result.current.mutating).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('reconciles server records after an ambiguous mutation failure', async () => {
    const createdTask = {
      ...sampleTask,
      id: 12,
      title: 'Task saved before connection failure'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockRejectedValueOnce(
        new TypeError('Connection lost after write')
      )
      .mockResolvedValueOnce(
        response(taskList([createdTask, sampleTask]))
      );

    const { result } = renderHook(() => useTasks());

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    await act(async () => {
      await expect(
        result.current.addTask({
          projectId: 11,
          title: createdTask.title
        })
      ).rejects.toMatchObject({
        code: 'NETWORK_ERROR'
      });
    });

    expect(result.current.tasks).toEqual([
      createdTask,
      sampleTask
    ]);

    expect(result.current.pagination.total).toBe(2);
    expect(result.current.error).toBeNull();

    expect(result.current.mutationError.code).toBe(
      'NETWORK_ERROR'
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('does not refresh after a pending mutation completes following unmount', async () => {
    const pendingMutation = deferred();

    const updatedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockReturnValueOnce(pendingMutation.promise);

    const { result, unmount } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    unmount();

    let updated;

    await act(async () => {
      pendingMutation.resolve(
        response({ data: updatedTask })
      );

      updated = await mutation;
    });

    expect(updated).toEqual(updatedTask);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('initializes correctly under React StrictMode', async () => {
    const { StrictMode } = await import('react');

    const firstRequest = deferred();

    fetchMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockResolvedValueOnce(response(taskList()));

    const wrapper = ({ children }) => (
      <StrictMode>{children}</StrictMode>
    );

    const { result } = renderHook(
      () => useTasks(),
      { wrapper }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    expect(
      fetchMock.mock.calls[0][1].signal.aborted
    ).toBe(true);

    await act(async () => {
      firstRequest.resolve(
        response(taskList([]))
      );
    });

    expect(result.current.tasks).toEqual([sampleTask]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('useTasks - reconciliation edge cases', () => {
  it('reconciles when filters return to their original value during refresh', async () => {
    const pendingRefresh = deferred();

    const completedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockResolvedValueOnce(
        response({ data: completedTask })
      )
      .mockReturnValueOnce(pendingRefresh.promise)
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: { status: 'To Do' }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const obsoleteSignal =
      fetchMock.mock.calls[2][1].signal;

    rerender({ status: 'Completed' });
    rerender({ status: 'To Do' });

    expect(obsoleteSignal.aborted).toBe(true);

    await act(async () => {
      pendingRefresh.resolve(
        response(taskList([]))
      );

      await mutation;
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(result.current.tasks).toEqual([]);
      expect(result.current.loading).toBe(false);
    });

    expect(
      requestUrl(3).searchParams.get('status')
    ).toBe('To Do');

    expect(result.current.pagination.total).toBe(0);
    expect(result.current.mutating).toBe(false);
    expect(result.current.error).toBeNull();

    expect(
      fetchMock.mock.calls.map(
        ([, options]) => options.method
      )
    ).toEqual([
      'GET',
      'PATCH',
      'GET',
      'GET'
    ]);
  });

  it('uses the latest filters during failed mutation reconciliation', async () => {
    const pendingRefresh = deferred();

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockResolvedValueOnce(
        response({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid task data'
          }
        }, 400)
      )
      .mockReturnValueOnce(pendingRefresh.promise)
      .mockResolvedValueOnce(
        response(taskList([]))
      );

    const { result, rerender } = renderHook(
      ({ status }) => useTasks({ status }),
      {
        initialProps: { status: 'To Do' }
      }
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { title: '' }
      ).catch(error => error);
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const obsoleteSignal =
      fetchMock.mock.calls[2][1].signal;

    rerender({ status: 'In Progress' });

    let mutationError;

    await act(async () => {
      pendingRefresh.resolve(
        response(taskList())
      );

      mutationError = await mutation;
    });

    expect(obsoleteSignal.aborted).toBe(true);

    expect(mutationError.code).toBe(
      'VALIDATION_ERROR'
    );

    expect(fetchMock).toHaveBeenCalledTimes(4);

    expect(
      requestUrl(3).searchParams.get('status')
    ).toBe('In Progress');

    expect(result.current.tasks).toEqual([]);
    expect(result.current.pagination.total).toBe(0);
    expect(result.current.loading).toBe(false);
    expect(result.current.mutating).toBe(false);
    expect(result.current.error).toBeNull();

    expect(result.current.mutationError.code).toBe(
      'VALIDATION_ERROR'
    );
  });

  it('stops reconciliation when unmounted during post-mutation refresh', async () => {
    const pendingRefresh = deferred();

    const updatedTask = {
      ...sampleTask,
      status: 'Completed'
    };

    fetchMock
      .mockResolvedValueOnce(response(taskList()))
      .mockResolvedValueOnce(
        response({ data: updatedTask })
      )
      .mockReturnValueOnce(pendingRefresh.promise);

    const { result, unmount } = renderHook(
      () => useTasks()
    );

    await waitFor(() => {
      expect(result.current.initialized).toBe(true);
    });

    let mutation;

    act(() => {
      mutation = result.current.editTask(
        sampleTask.id,
        { status: 'Completed' }
      );
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const refreshSignal =
      fetchMock.mock.calls[2][1].signal;

    unmount();

    expect(refreshSignal.aborted).toBe(true);

    let updated;

    await act(async () => {
      pendingRefresh.resolve(
        response(taskList([updatedTask]))
      );

      updated = await mutation;
    });

    expect(updated).toEqual(updatedTask);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
