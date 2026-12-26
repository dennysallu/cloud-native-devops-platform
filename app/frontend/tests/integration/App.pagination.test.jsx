import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import App from '../../src/App.jsx';

const timestamp = '2026-12-26T12:00:00.000Z';

const projects = [
  {
    id: 11,
    name: 'Personal',
    description: '',
    createdAt: timestamp,
    updatedAt: timestamp
  },
  {
    id: 12,
    name: 'Engineering',
    description: '',
    createdAt: timestamp,
    updatedAt: timestamp
  }
];

function createTasks(count) {
  return Array.from(
    { length: count },
    (_, index) => {
      const id = index + 1;

      return {
        id,
        projectId: id % 2 === 0 ? 12 : 11,
        projectName: id % 2 === 0
          ? 'Engineering'
          : 'Personal',
        title: `Pagination task ${String(id).padStart(3, '0')}`,
        description: `Description for task ${id}`,
        priority: ['Low', 'Medium', 'High'][index % 3],
        status: ['To Do', 'In Progress', 'Completed'][index % 3],
        dueDate: null,
        createdAt: timestamp,
        updatedAt: timestamp
      };
    }
  );
}

function jsonResponse(data, status = 200) {
  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        'Content-Type': 'application/json'
      }
    }
  );
}

function deferred() {
  let resolve;

  const promise = new Promise(res => {
    resolve = res;
  });

  return { promise, resolve };
}

describe('App - server-side pagination', () => {
  let records;
  let fetchMock;
  let requests;
  let failNextRead;
  let pendingRead;

  beforeEach(() => {
    records = createTasks(45);
    requests = [];
    failNextRead = false;
    pendingRead = null;

    fetchMock = vi.fn(async (input, options = {}) => {
      const url = new URL(
        String(input),
        'http://taskflow.test'
      );

      const method = options.method || 'GET';

      requests.push({
        method,
        path: url.pathname,
        query: Object.fromEntries(url.searchParams)
      });

      if (
        method === 'GET' &&
        url.pathname === '/api/projects'
      ) {
        return jsonResponse({
          data: projects
        });
      }

      if (
        method === 'GET' &&
        url.pathname === '/api/tasks'
      ) {
        if (
          failNextRead &&
          url.searchParams.get('limit') !== '1'
        ) {
          failNextRead = false;

          return jsonResponse({
            error: {
              code: 'INTERNAL_ERROR',
              message: 'Unable to load task page'
            }
          }, 500);
        }

        const query = url.searchParams;

        const page = Number(query.get('page') || 1);
        const limit = Number(query.get('limit') || 20);

        let filtered = [...records];

        if (query.has('projectId')) {
          filtered = filtered.filter(task =>
            task.projectId === Number(
              query.get('projectId')
            )
          );
        }

        for (const field of [
          'status',
          'priority',
          'dueDate'
        ]) {
          if (query.has(field)) {
            filtered = filtered.filter(task =>
              task[field] === query.get(field)
            );
          }
        }

        if (query.has('search')) {
          const search = query.get('search')
            .toLowerCase();

          filtered = filtered.filter(task =>
            task.title.toLowerCase().includes(search) ||
            task.description.toLowerCase().includes(search)
          );
        }

        const sortBy = query.get('sortBy') || 'createdAt';

        const direction =
          query.get('sortOrder') === 'asc' ? 1 : -1;

        const priorities = {
          Low: 1,
          Medium: 2,
          High: 3
        };

        filtered.sort((a, b) => {
          let left = a[sortBy];
          let right = b[sortBy];

          if (sortBy === 'priority') {
            left = priorities[a.priority];
            right = priorities[b.priority];
          }

          if (left === null && right !== null) return 1;
          if (right === null && left !== null) return -1;

          if (left < right) return -direction;
          if (left > right) return direction;

          return (a.id - b.id) * direction;
        });

        const total = filtered.length;
        const offset = (page - 1) * limit;

        const result = jsonResponse({
          data: filtered.slice(offset, offset + limit),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
          }
        });

        if (
          pendingRead &&
          url.searchParams.get('limit') !== '1'
        ) {
          const pending = pendingRead;

          pendingRead = null;

          await pending.promise;
        }

        return result;
      }

      const taskMatch = url.pathname.match(
        /^\/api\/tasks\/(\d+)$/
      );

      if (taskMatch && method === 'DELETE') {
        const id = Number(taskMatch[1]);

        if (!records.some(task => task.id === id)) {
          return jsonResponse({
            error: {
              code: 'TASK_NOT_FOUND',
              message: 'Task not found'
            }
          }, 404);
        }

        records = records.filter(task => task.id !== id);

        return new Response(null, {
          status: 204
        });
      }

      return jsonResponse({
        error: {
          code: 'NOT_FOUND',
          message: `Unexpected request: ${method} ${url.pathname}`
        }
      }, 404);
    });

    vi.stubGlobal('fetch', fetchMock);
  });

  function taskRequests() {
    return requests.filter(request =>
      request.method === 'GET' &&
      request.path === '/api/tasks' &&
      request.query.limit !== '1'
    );
  }

  function mutationRequests() {
    return requests.filter(request =>
      request.method !== 'GET'
    );
  }

  function taskList() {
    return screen.getByRole('list', {
      name: 'Tasks'
    });
  }

  function displayedTasks() {
    return within(taskList())
      .getAllByRole('listitem');
  }

  function pageButton(page) {
    return screen.getByRole('button', {
      name: `Page ${page}`,
      exact: true
    });
  }

  function nextButton() {
    return screen.getByRole('button', {
      name: 'Next page'
    });
  }

  function previousButton() {
    return screen.getByRole('button', {
      name: 'Previous page'
    });
  }

  async function expectPage(page, count, total) {
    const start = (page - 1) * 20 + 1;
    const end = start + count - 1;

    await waitFor(() => {
      expect(
        screen.getByText(
          `Showing ${start}–${end} of ${total} tasks`
        )
      ).toBeTruthy();

      expect(displayedTasks()).toHaveLength(count);

      expect(
        Number(taskRequests().at(-1).query.page)
      ).toBe(page);
    });
  }

  async function renderLoaded() {
    render(<App />);

    await expectPage(
      1,
      Math.min(records.length, 20),
      records.length
    );
  }

  async function navigateTo(page, count = 20, total = 45) {
    fireEvent.click(pageButton(page));

    await expectPage(page, count, total);
  }

  async function deleteDisplayedTask(title) {
    fireEvent.click(
      screen.getByRole('button', {
        name: `Delete task ${title}`,
        exact: true
      })
    );

    const dialog = screen.getByRole('alertdialog');

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /^Delete(?: task)?$/i
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('alertdialog')
      ).toBeNull();
    });
  }

  it('loads the first page with the configured page size', async () => {
    await renderLoaded();

    expect(taskRequests().at(-1).query).toMatchObject({
      page: '1',
      limit: '20'
    });

    expect(previousButton().disabled).toBe(true);
    expect(nextButton().disabled).toBe(false);

    expect(mutationRequests()).toEqual([]);
  });

  it('navigates to the next page', async () => {
    await renderLoaded();

    fireEvent.click(nextButton());

    await expectPage(2, 20, 45);

    expect(
      pageButton(2).getAttribute('aria-current')
    ).toBe('page');
  });

  it('navigates to the previous page', async () => {
    await renderLoaded();

    await navigateTo(2);

    fireEvent.click(previousButton());

    await expectPage(1, 20, 45);
  });

  it('navigates directly to the final partial page', async () => {
    await renderLoaded();

    await navigateTo(3, 5);

    expect(nextButton().disabled).toBe(true);

    expect(
      pageButton(3).getAttribute('aria-current')
    ).toBe('page');
  });

  it('does not request an already selected page', async () => {
    await renderLoaded();

    const previousCount = taskRequests().length;

    fireEvent.click(pageButton(1));

    expect(taskRequests()).toHaveLength(previousCount);
  });

  it('displays different records on different pages', async () => {
    await renderLoaded();

    const firstPage = displayedTasks().map(
      element => element.getAttribute('aria-label')
    );

    await navigateTo(2);

    const secondPage = displayedTasks().map(
      element => element.getAttribute('aria-label')
    );

    expect(
      firstPage.some(title => secondPage.includes(title))
    ).toBe(false);
  });

  it('resets to page one when search changes', async () => {
    await renderLoaded();

    await navigateTo(2);

    const requestStart = taskRequests().length;

    fireEvent.change(
      screen.getByRole('searchbox', {
        name: 'Search tasks'
      }),
      {
        target: {
          value: 'Pagination task 001'
        }
      }
    );

    await expectPage(1, 1, 1);

    const searchRequests = taskRequests()
      .slice(requestStart)
      .filter(request => request.query.search);

    expect(searchRequests.length).toBeGreaterThan(0);

    for (const request of searchRequests) {
      expect(request.query.page).toBe('1');
    }
  });

  it('returns to page one when search is cleared', async () => {
    await renderLoaded();

    fireEvent.change(
      screen.getByRole('searchbox', {
        name: 'Search tasks'
      }),
      {
        target: {
          value: 'Pagination task'
        }
      }
    );

    await waitFor(() => {
      expect(
        taskRequests().at(-1).query.search
      ).toBe('Pagination task');

      expect(nextButton().disabled).toBe(false);
    });

    await navigateTo(2);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clear search'
      })
    );

    await expectPage(1, 20, 45);

    expect(
      taskRequests().at(-1).query.search
    ).toBeUndefined();
  });

  it('resets to page one when priority changes', async () => {
    await renderLoaded();

    await navigateTo(3, 5);

    const requestStart = taskRequests().length;

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Filter by priority'
      }),
      {
        target: {
          value: 'High'
        }
      }
    );

    await expectPage(1, 15, 15);

    const filteredRequests = taskRequests()
      .slice(requestStart)
      .filter(request =>
        request.query.priority === 'High'
      );

    expect(filteredRequests.length).toBeGreaterThan(0);

    for (const request of filteredRequests) {
      expect(request.query.page).toBe('1');
    }
  });

  it('resets to page one when status changes', async () => {
    await renderLoaded();

    await navigateTo(2);

    fireEvent.click(
      screen.getByRole('button', {
        name: /^Completed(?:\s*\d+)?$/i
      })
    );

    await expectPage(1, 15, 15);

    expect(
      taskRequests().at(-1).query.status
    ).toBe('Completed');
  });

  it('resets to page one when the project changes', async () => {
    await renderLoaded();

    await navigateTo(3, 5);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Engineering',
        exact: true
      })
    );

    await expectPage(1, 20, 22);

    expect(
      taskRequests().at(-1).query.projectId
    ).toBe('12');
  });

  it('resets to page one when sorting changes', async () => {
    await renderLoaded();

    await navigateTo(2);

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Sort tasks'
      }),
      {
        target: {
          value: 'oldest'
        }
      }
    );

    await expectPage(1, 20, 45);

    expect(taskRequests().at(-1).query).toMatchObject({
      sortBy: 'createdAt',
      sortOrder: 'asc',
      page: '1'
    });
  });

  it('does not restore an obsolete page when filters are cleared', async () => {
    await renderLoaded();

    await navigateTo(3, 5);

    const priority = screen.getByRole('combobox', {
      name: 'Filter by priority'
    });

    fireEvent.change(priority, {
      target: {
        value: 'High'
      }
    });

    await expectPage(1, 15, 15);

    fireEvent.change(priority, {
      target: {
        value: 'All priorities'
      }
    });

    await expectPage(1, 20, 45);
  });

  it('hides pagination navigation for unmatched search results', async () => {
    await renderLoaded();

    await navigateTo(2);

    fireEvent.change(
      screen.getByRole('searchbox', {
        name: 'Search tasks'
      }),
      {
        target: {
          value: 'no-matching-pagination-task'
        }
      }
    );

    await waitFor(() => {
      expect(
        screen.getByText('Showing 0 tasks')
      ).toBeTruthy();

      expect(
        screen.queryByRole('navigation', {
          name: 'Task pagination'
        })
      ).toBeNull();
    });

    expect(
      taskRequests().at(-1).query.page
    ).toBe('1');
  });

  it('corrects the page after deleting its last record', async () => {
    records = createTasks(41);

    await renderLoaded();

    await navigateTo(3, 1, 41);

    const title = displayedTasks()[0]
      .getAttribute('aria-label');

    await deleteDisplayedTask(title);

    await expectPage(2, 20, 40);

    expect(records).toHaveLength(40);

    expect(nextButton().disabled).toBe(true);

    expect(mutationRequests()).toHaveLength(1);

    expect(
      mutationRequests()[0].method
    ).toBe('DELETE');
  });

  it('retains a valid page after deleting one of its records', async () => {
    await renderLoaded();

    await navigateTo(3, 5);

    const title = displayedTasks()[0]
      .getAttribute('aria-label');

    await deleteDisplayedTask(title);

    await expectPage(3, 4, 44);

    expect(records).toHaveLength(44);

    expect(mutationRequests()).toHaveLength(1);
  });

  it('handles deletion of the final remaining task', async () => {
    records = createTasks(1);

    await renderLoaded();

    const title = displayedTasks()[0]
      .getAttribute('aria-label');

    await deleteDisplayedTask(title);

    await waitFor(() => {
      expect(
        screen.getByText('Showing 0 tasks')
      ).toBeTruthy();
    });

    expect(records).toHaveLength(0);

    expect(
      screen.queryByRole('navigation', {
        name: 'Task pagination'
      })
    ).toBeNull();

    expect(
      taskRequests().at(-1).query.page
    ).toBe('1');
  });

  it('hides outdated records while a new page loads', async () => {
    await renderLoaded();

    const pending = deferred();

    pendingRead = pending;

    fireEvent.click(nextButton());

    await waitFor(() => {
      expect(
        taskRequests().at(-1).query.page
      ).toBe('2');

      expect(
        screen.queryByRole('list', {
          name: 'Tasks'
        })
      ).toBeNull();

      expect(nextButton().disabled).toBe(true);
    });

    await act(async () => {
      pending.resolve();
    });

    await expectPage(2, 20, 45);
  });

  it('recovers from a failed page request', async () => {
    await renderLoaded();

    failNextRead = true;

    fireEvent.click(nextButton());

    await waitFor(() => {
      expect(
        screen.getByText('Unable to load task page')
      ).toBeTruthy();
    });

    expect(
      screen.queryByRole('list', {
        name: 'Tasks'
      })
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', {
        name: /retry/i
      })
    );

    await expectPage(2, 20, 45);
  });

  it('does not mutate records during pagination and filtering', async () => {
    await renderLoaded();

    await navigateTo(2);

    await navigateTo(3, 5);

    fireEvent.click(previousButton());

    await expectPage(2, 20, 45);

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Filter by priority'
      }),
      {
        target: {
          value: 'Low'
        }
      }
    );

    await expectPage(1, 15, 15);

    expect(records).toEqual(createTasks(45));

    expect(mutationRequests()).toEqual([]);
  });
});
