import { StrictMode } from 'react';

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

import { useProjects } from '../../src/hooks/useProjects.js';
import { ApiError } from '../../src/api/client.js';

const personal = {
  id: 11,
  name: 'Personal',
  description: 'Personal tasks',
  createdAt: '2026-12-26T13:42:58.915Z',
  updatedAt: '2026-12-26T13:42:58.915Z'
};

const work = {
  id: 12,
  name: 'Work',
  description: 'Work-related tasks',
  createdAt: '2026-12-26T14:00:00.000Z',
  updatedAt: '2026-12-26T14:00:00.000Z'
};

let fetchMock;

function jsonResponse(payload, status = 200) {
  return new Response(
    status === 204 ? null : JSON.stringify(payload),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'project-hook-test'
      }
    }
  );
}

function errorResponse(code, message, status) {
  return jsonResponse({
    error: {
      code,
      message,
      requestId: 'project-hook-error'
    }
  }, status);
}

// Create a promise that can be resolved manually.
// This allows us to simulate slow or overlapping requests.
function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

async function renderLoaded(projects = [personal]) {
  fetchMock.mockResolvedValueOnce(
    jsonResponse({ data: projects })
  );

  const hook = renderHook(() => useProjects());

  await waitFor(() => {
    expect(hook.result.current.loading).toBe(false);
  });

  expect(hook.result.current.projects).toEqual(projects);

  return hook;
}

beforeEach(() => {
  fetchMock = vi.fn();

  vi.stubGlobal('fetch', fetchMock);
});

describe('useProjects - initial loading', () => {
  it('loads projects when the hook mounts', async () => {
    const { result } = await renderLoaded();

    expect(result.current.projects).toEqual([personal]);
    expect(result.current.error).toBeNull();
    expect(result.current.mutating).toBe(false);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects',
      expect.objectContaining({
        method: 'GET'
      })
    );
  });

  it('exposes loading state while a request is pending', async () => {
    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    const { result } = renderHook(() => useProjects());

    expect(result.current.loading).toBe(true);
    expect(result.current.projects).toEqual([]);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: [personal] })
      );
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.projects).toEqual([personal]);
  });

  it('stores initial loading errors and supports clearing them', async () => {
    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'INTERNAL_SERVER_ERROR',
        'Unable to retrieve projects',
        500
      )
    );

    const { result } = renderHook(() => useProjects());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error.status).toBe(500);
    expect(result.current.projects).toEqual([]);

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});

describe('useProjects - refresh and cancellation', () => {
  it('refreshes the project list from the backend', async () => {
    const { result } = await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: [personal, work] })
    );

    await act(async () => {
      await result.current.refreshProjects();
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('cancels obsolete reads and ignores stale responses', async () => {
    const { result } = await renderLoaded();

    const oldRequest = deferred();
    const newRequest = deferred();

    fetchMock
      .mockReturnValueOnce(oldRequest.promise)
      .mockReturnValueOnce(newRequest.promise);

    let oldRefresh;
    let newRefresh;

    act(() => {
      oldRefresh = result.current.refreshProjects();
    });

    const oldSignal =
      fetchMock.mock.calls[1][1].signal;

    act(() => {
      newRefresh = result.current.refreshProjects();
    });

    expect(oldSignal.aborted).toBe(true);

    await act(async () => {
      newRequest.resolve(
        jsonResponse({ data: [personal, work] })
      );

      await newRefresh;
    });

    await act(async () => {
      oldRequest.resolve(
        jsonResponse({ data: [personal] })
      );

      await oldRefresh;
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('recovers from a failed read through refresh', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    const { result } = renderHook(() => useProjects());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.error.code).toBe('NETWORK_ERROR');

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: [personal] })
    );

    await act(async () => {
      await result.current.refreshProjects();
    });

    expect(result.current.projects).toEqual([personal]);
    expect(result.current.error).toBeNull();
  });
});

describe('useProjects - project creation', () => {
  it('adds a project after backend confirmation', async () => {
    const { result } = await renderLoaded();

    const payload = {
      name: 'Work',
      description: 'Work-related tasks'
    };

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: work }, 201)
    );

    let created;

    await act(async () => {
      created = await result.current.addProject(payload);
    });

    expect(created).toEqual(work);

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(payload)
      })
    );

    expect(result.current.mutating).toBe(false);
  });

  it('keeps the project list unchanged while creation is pending', async () => {
    const { result } = await renderLoaded();

    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    let mutation;

    act(() => {
      mutation = result.current.addProject({
        name: 'Work'
      });
    });

    expect(result.current.mutating).toBe(true);
    expect(result.current.projects).toEqual([personal]);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: work }, 201)
      );

      await mutation;
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(result.current.mutating).toBe(false);
  });
});

describe('useProjects - project editing', () => {
  it('replaces the edited project with the confirmed record', async () => {
    const { result } = await renderLoaded([
      personal,
      work
    ]);

    const updated = {
      ...work,
      name: 'Engineering'
    };

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: updated })
    );

    await act(async () => {
      await result.current.editProject(work.id, {
        name: 'Engineering'
      });
    });

    expect(result.current.projects).toEqual([
      personal,
      updated
    ]);

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects/12',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          name: 'Engineering'
        })
      })
    );
  });
});

describe('useProjects - project deletion', () => {
  it('removes a project after successful HTTP 204', async () => {
    const { result } = await renderLoaded([
      personal,
      work
    ]);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(null, 204)
    );

    let deleted;

    await act(async () => {
      deleted = await result.current.removeProject(work.id);
    });

    expect(deleted).toBeNull();
    expect(result.current.projects).toEqual([personal]);

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects/12',
      expect.objectContaining({
        method: 'DELETE'
      })
    );
  });
});

describe('useProjects - mutation errors', () => {
  it('preserves project state after a duplicate-name conflict', async () => {
    const { result } = await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'PROJECT_NAME_CONFLICT',
        'Project name already exists',
        409
      )
    );

    await act(async () => {
      await expect(
        result.current.addProject({
          name: 'Personal'
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'PROJECT_NAME_CONFLICT'
      });
    });

    expect(result.current.projects).toEqual([personal]);
    expect(result.current.error.status).toBe(409);
    expect(result.current.mutating).toBe(false);
  });

  it('preserves project state after a failed update', async () => {
    const { result } = await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'VALIDATION_ERROR',
        'Request validation failed',
        400
      )
    );

    await act(async () => {
      await expect(
        result.current.editProject(personal.id, {
          name: ''
        })
      ).rejects.toMatchObject({
        status: 400,
        code: 'VALIDATION_ERROR'
      });
    });

    expect(result.current.projects).toEqual([personal]);
    expect(result.current.mutating).toBe(false);
  });

  it('preserves projects containing tasks after deletion is rejected', async () => {
    const { result } = await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'PROJECT_HAS_TASKS',
        'Project contains tasks',
        409
      )
    );

    await act(async () => {
      await expect(
        result.current.removeProject(personal.id)
      ).rejects.toMatchObject({
        status: 409,
        code: 'PROJECT_HAS_TASKS'
      });
    });

    expect(result.current.projects).toEqual([personal]);

    expect(result.current.error.code).toBe(
      'PROJECT_HAS_TASKS'
    );

    expect(result.current.mutating).toBe(false);
  });
});

describe('useProjects - concurrent operations', () => {
  it('prevents simultaneous project mutations', async () => {
    const { result } = await renderLoaded();

    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    let firstMutation;
    let secondResult;

    act(() => {
      firstMutation = result.current.addProject({
        name: 'Work'
      });
    });

    await act(async () => {
      secondResult = await result.current.addProject({
        name: 'Another project'
      });
    });

    expect(secondResult).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: work }, 201)
      );

      await firstMutation;
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);
  });

  it('prevents refresh while a mutation is running', async () => {
    const { result } = await renderLoaded();

    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    let mutation;

    act(() => {
      mutation = result.current.addProject({
        name: 'Work'
      });
    });

    await act(async () => {
      await result.current.refreshProjects();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: work }, 201)
      );

      await mutation;
    });

    expect(result.current.mutating).toBe(false);
  });

  it('cancels an active read before applying a mutation', async () => {
    const { result } = await renderLoaded();

    const staleRequest = deferred();

    fetchMock
      .mockReturnValueOnce(staleRequest.promise)
      .mockResolvedValueOnce(
        jsonResponse({ data: work }, 201)
      );

    let refresh;

    act(() => {
      refresh = result.current.refreshProjects();
    });

    const readSignal =
      fetchMock.mock.calls[1][1].signal;

    await act(async () => {
      await result.current.addProject({
        name: 'Work'
      });
    });

    expect(readSignal.aborted).toBe(true);

    await act(async () => {
      staleRequest.resolve(
        jsonResponse({ data: [personal] })
      );

      await refresh;
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(result.current.loading).toBe(false);
    expect(result.current.mutating).toBe(false);
  });
});

describe('useProjects - component lifecycle', () => {
  it('cancels an active read when the component unmounts', async () => {
    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    const { unmount } = renderHook(() => useProjects());

    const signal =
      fetchMock.mock.calls[0][1].signal;

    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);

    await act(async () => {
      request.reject(
        new DOMException('Cancelled', 'AbortError')
      );
    });
  });

  it('handles React StrictMode effect cleanup and reinitialization', async () => {
    const firstRequest = deferred();

    fetchMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockResolvedValueOnce(
        jsonResponse({ data: [personal] })
      );

    const { result } = renderHook(
      () => useProjects(),
      { wrapper: StrictMode }
    );

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expect(
      fetchMock.mock.calls[0][1].signal.aborted
    ).toBe(true);

    await act(async () => {
      firstRequest.resolve(
        jsonResponse({ data: [] })
      );
    });

    expect(result.current.projects).toEqual([personal]);
    expect(result.current.error).toBeNull();
  });
});

describe('useProjects - initialization protection', () => {
  it('remains uninitialized while the initial request is pending', async () => {
    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    const { result } = renderHook(() => useProjects());

    expect(result.current.initialized).toBe(false);
    expect(result.current.loading).toBe(true);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: [personal] })
      );
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(result.current.projects).toEqual([personal]);
  });

  it('initializes successfully when the backend returns no projects', async () => {
    const { result } = await renderLoaded([]);

    expect(result.current.initialized).toBe(true);
    expect(result.current.projects).toEqual([]);
    expect(result.current.error).toBeNull();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: work }, 201)
    );

    await act(async () => {
      await result.current.addProject({
        name: 'Work'
      });
    });

    expect(result.current.projects).toEqual([work]);
  });

  it('blocks all mutations before initialization completes', async () => {
    const request = deferred();

    fetchMock.mockReturnValueOnce(request.promise);

    const { result } = renderHook(() => useProjects());

    const outcomes = [];

    await act(async () => {
      outcomes.push(
        await result.current.addProject({
          name: 'Work'
        })
      );

      outcomes.push(
        await result.current.editProject(11, {
          name: 'Updated Personal'
        })
      );

      outcomes.push(
        await result.current.removeProject(11)
      );
    });

    expect(outcomes).toEqual([
      undefined,
      undefined,
      undefined
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      fetchMock.mock.calls[0][1].signal.aborted
    ).toBe(false);

    expect(result.current.loading).toBe(true);
    expect(result.current.mutating).toBe(false);
    expect(result.current.initialized).toBe(false);

    await act(async () => {
      request.resolve(
        jsonResponse({ data: [personal] })
      );
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.projects).toEqual([personal]);
  });

  it('keeps mutations blocked after an initial request failure', async () => {
    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'INTERNAL_SERVER_ERROR',
        'Unable to retrieve projects',
        500
      )
    );

    const { result } = renderHook(() => useProjects());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.initialized).toBe(false);

    let outcome;

    await act(async () => {
      outcome = await result.current.addProject({
        name: 'Work'
      });
    });

    expect(outcome).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.current.projects).toEqual([]);
  });

  it('allows mutations after a successful initialization retry', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    const { result } = renderHook(() => useProjects());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.initialized).toBe(false);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: [personal] })
    );

    await act(async () => {
      await result.current.refreshProjects();
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.error).toBeNull();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: work }, 201)
    );

    await act(async () => {
      await result.current.addProject({
        name: 'Work'
      });
    });

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('retains initialization and existing projects after a refresh failure', async () => {
    const { result } = await renderLoaded();

    expect(result.current.initialized).toBe(true);

    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    await act(async () => {
      await result.current.refreshProjects();
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.projects).toEqual([personal]);
    expect(result.current.error.code).toBe('NETWORK_ERROR');
    expect(result.current.loading).toBe(false);
  });

  it('retains initialization and permits retry after a failed mutation', async () => {
    const { result } = await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      errorResponse(
        'PROJECT_NAME_CONFLICT',
        'Project name already exists',
        409
      )
    );

    await act(async () => {
      await expect(
        result.current.addProject({
          name: 'Personal'
        })
      ).rejects.toMatchObject({
        status: 409,
        code: 'PROJECT_NAME_CONFLICT'
      });
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.projects).toEqual([personal]);
    expect(result.current.mutating).toBe(false);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: work }, 201)
    );

    await act(async () => {
      await result.current.addProject({
        name: 'Work'
      });
    });

    expect(result.current.initialized).toBe(true);
    expect(result.current.error).toBeNull();

    expect(result.current.projects).toEqual([
      personal,
      work
    ]);
  });
});
