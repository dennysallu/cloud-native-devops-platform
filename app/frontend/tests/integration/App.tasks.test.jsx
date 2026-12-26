import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import App from '../../src/App.jsx';

const projects = [
  {
    id: 11,
    name: 'Personal',
    description: 'Personal tasks'
  },
  {
    id: 12,
    name: 'Engineering',
    description: 'Infrastructure tasks'
  }
];

const timestamp = '2026-12-26T13:42:58.915Z';

const initialTasks = [
  {
    id: 9,
    projectId: 11,
    projectName: 'Personal',
    title: 'Explore the TaskFlow dashboard',
    description: 'Get familiar with your task manager.',
    priority: 'Medium',
    status: 'To Do',
    dueDate: null,
    createdAt: timestamp,
    updatedAt: timestamp
  },
  {
    id: 10,
    projectId: 12,
    projectName: 'Engineering',
    title: 'Configure monitoring',
    description: 'Prepare application monitoring.',
    priority: 'High',
    status: 'In Progress',
    dueDate: null,
    createdAt: timestamp,
    updatedAt: timestamp
  },
  {
    id: 11,
    projectId: 11,
    projectName: 'Personal',
    title: 'Take a short break',
    description: 'A little reset goes a long way.',
    priority: 'Low',
    status: 'Completed',
    dueDate: null,
    createdAt: timestamp,
    updatedAt: timestamp
  }
];

let records;
let nextId;
let fetchMock;
let failNextRead;
let failNextMutation;

function response(data, status = 200) {
  return new Response(
    status === 204 ? null : JSON.stringify(data),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'task-integration-test'
      }
    }
  );
}

function apiError(code, message, status) {
  return response({
    error: { code, message }
  }, status);
}

function button(name) {
  return screen.getByRole('button', {
    name,
    exact: true
  });
}

function taskRow(title) {
  return screen.getByRole('listitem', {
    name: title,
    exact: true
  });
}

function mutationCalls() {
  return fetchMock.mock.calls.filter(
    ([, options]) =>
      ['POST', 'PATCH', 'DELETE'].includes(
        options?.method
      )
  );
}

async function renderLoaded() {
  const view = render(<App />);

  await waitFor(() => {
    expect(button('Add a task').disabled).toBe(false);
  });

  return view;
}

function openTaskForm() {
  fireEvent.click(button('Add a task'));

  return screen.getByRole('dialog');
}

function titleInput(dialog) {
  return within(dialog).getByRole('textbox', {
    name: /task title/i
  });
}

beforeEach(() => {
  records = structuredClone(initialTasks);
  nextId = 100;
  failNextRead = false;
  failNextMutation = false;

  fetchMock = vi.fn(async (url, options = {}) => {
    const request = new URL(
      url,
      'http://taskflow.test'
    );

    const method = options.method ?? 'GET';
    const pathname = request.pathname;

    if (
      pathname === '/api/projects' &&
      method === 'GET'
    ) {
      return response({ data: projects });
    }

    if (
      pathname === '/api/tasks' &&
      method === 'GET'
    ) {
      if (
        failNextRead &&
        request.searchParams.get('limit') !== '1'
      ) {
        failNextRead = false;
        throw new TypeError('Network unavailable');
      }

      const projectId =
        request.searchParams.get('projectId');

      const page = Number(
        request.searchParams.get('page') ?? 1
      );

      const limit = Number(
        request.searchParams.get('limit') ?? 20
      );

      const status =
        request.searchParams.get('status');

      const priority =
        request.searchParams.get('priority');

      const search =
        request.searchParams.get('search')
          ?.trim()
          .toLowerCase();

      const dueDate =
        request.searchParams.get('dueDate');

      const sortBy =
        request.searchParams.get('sortBy') ??
        'createdAt';

      const sortOrder =
        request.searchParams.get('sortOrder') ??
        'desc';

      const filtered = records.filter(task => {
        if (
          projectId !== null &&
          task.projectId !== Number(projectId)
        ) {
          return false;
        }

        if (status && task.status !== status) {
          return false;
        }

        if (priority && task.priority !== priority) {
          return false;
        }

        if (dueDate && task.dueDate !== dueDate) {
          return false;
        }

        if (
          search &&
          !task.title.toLowerCase().includes(search) &&
          !task.description.toLowerCase().includes(search)
        ) {
          return false;
        }

        return true;
      });

      const priorityRank = {
        Low: 1,
        Medium: 2,
        High: 3
      };

      const direction = sortOrder === 'asc' ? 1 : -1;

      filtered.sort((a, b) => {
        let left = a[sortBy];
        let right = b[sortBy];

        if (sortBy === 'priority') {
          left = priorityRank[a.priority];
          right = priorityRank[b.priority];
        }

        // Keep tasks without due dates at the end.
        if (sortBy === 'dueDate') {
          if (left === null && right !== null) {
            return 1;
          }

          if (right === null && left !== null) {
            return -1;
          }
        }

        let comparison = 0;

        if (left < right) {
          comparison = -1;
        } else if (left > right) {
          comparison = 1;
        }

        return comparison === 0
          ? (a.id - b.id) * direction
          : comparison * direction;
      });

      return response({
        data: filtered.slice(
          (page - 1) * limit,
          page * limit
        ),
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.ceil(
            filtered.length / limit
          )
        }
      });
    }

    if (
      pathname === '/api/tasks' ||
      pathname.startsWith('/api/tasks/')
    ) {
      if (failNextMutation) {
        failNextMutation = false;

        return apiError(
          'INTERNAL_ERROR',
          'Task operation failed',
          500
        );
      }
    }

    if (
      pathname === '/api/tasks' &&
      method === 'POST'
    ) {
      const data = JSON.parse(options.body);

      const project = projects.find(
        item => item.id === data.projectId
      );

      if (!project) {
        return apiError(
          'PROJECT_NOT_FOUND',
          'Project not found',
          404
        );
      }

      const task = {
        ...data,
        id: nextId++,
        projectName: project.name,
        createdAt: timestamp,
        updatedAt: timestamp
      };

      records.unshift(task);

      return response({ data: task }, 201);
    }

    const match = pathname.match(
      /^\/api\/tasks\/(\d+)$/
    );

    if (match) {
      const id = Number(match[1]);

      const index = records.findIndex(
        task => task.id === id
      );

      if (index === -1) {
        return apiError(
          'TASK_NOT_FOUND',
          'Task not found',
          404
        );
      }

      if (method === 'PATCH') {
        const data = JSON.parse(options.body);

        const updated = {
          ...records[index],
          ...data
        };

        const project = projects.find(
          item => item.id === updated.projectId
        );

        if (!project) {
          return apiError(
            'PROJECT_NOT_FOUND',
            'Project not found',
            404
          );
        }

        updated.projectName = project.name;

        records[index] = updated;

        return response({ data: updated });
      }

      if (method === 'DELETE') {
        records.splice(index, 1);

        return response(null, 204);
      }
    }

    throw new Error(
      `Unexpected API request: ${method} ${url}`
    );
  });

  vi.stubGlobal('fetch', fetchMock);
});

describe('App - task management integration', () => {
  it('loads tasks from the backend API', async () => {
    await renderLoaded();

    for (const task of initialTasks) {
      expect(taskRow(task.title)).toBeTruthy();
    }

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/tasks?'),
      expect.objectContaining({
        method: 'GET'
      })
    );

    expect(mutationCalls()).toHaveLength(0);
  });

  it('creates a task and displays the server-generated record', async () => {
    await renderLoaded();

    const dialog = openTaskForm();

    fireEvent.change(titleInput(dialog), {
      target: { value: 'Deploy TaskFlow' }
    });

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Create task',
        exact: true
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(taskRow('Deploy TaskFlow')).toBeTruthy();
    });

    expect(records).toHaveLength(4);

    const created = records.find(
      task => task.title === 'Deploy TaskFlow'
    );

    expect(created).toMatchObject({
      id: 100,
      projectId: 11,
      priority: 'Medium',
      status: 'To Do',
      dueDate: null
    });

    expect(mutationCalls()).toHaveLength(1);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tasks',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          title: 'Deploy TaskFlow',
          description: '',
          projectId: 11,
          priority: 'Medium',
          status: 'To Do',
          dueDate: null
        })
      })
    );
  });

  it('edits an existing task', async () => {
    await renderLoaded();

    fireEvent.click(
      button('Edit task Explore the TaskFlow dashboard')
    );

    const dialog = screen.getByRole('dialog');

    expect(titleInput(dialog).value).toBe(
      'Explore the TaskFlow dashboard'
    );

    fireEvent.change(titleInput(dialog), {
      target: { value: 'Review TaskFlow deployment' }
    });

    fireEvent.click(button('Save changes'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();

      expect(
        taskRow('Review TaskFlow deployment')
      ).toBeTruthy();
    });

    expect(
      records.find(task => task.id === 9).title
    ).toBe('Review TaskFlow deployment');

    expect(records).toHaveLength(3);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tasks/9',
      expect.objectContaining({
        method: 'PATCH'
      })
    );
  });

  it('changes a task status through the status selector', async () => {
    await renderLoaded();

    const name =
      'Status for Explore the TaskFlow dashboard';

    fireEvent.change(
      screen.getByRole('combobox', { name }),
      {
        target: { value: 'In Progress' }
      }
    );

    await waitFor(() => {
      expect(
        screen.getByRole('combobox', { name }).value
      ).toBe('In Progress');

      expect(button('Add a task').disabled).toBe(false);
    });

    expect(
      records.find(task => task.id === 9).status
    ).toBe('In Progress');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tasks/9',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          status: 'In Progress'
        })
      })
    );
  });

  it('completes a task using the completion shortcut', async () => {
    await renderLoaded();

    fireEvent.click(
      button('Complete task Explore the TaskFlow dashboard')
    );

    await waitFor(() => {
      expect(
        button('Reopen task Explore the TaskFlow dashboard')
      ).toBeTruthy();

      expect(button('Add a task').disabled).toBe(false);
    });

    expect(
      records.find(task => task.id === 9).status
    ).toBe('Completed');
  });

  it('reopens a completed task', async () => {
    await renderLoaded();

    fireEvent.click(
      button('Reopen task Take a short break')
    );

    await waitFor(() => {
      expect(
        button('Complete task Take a short break')
      ).toBeTruthy();

      expect(button('Add a task').disabled).toBe(false);
    });

    expect(
      records.find(task => task.id === 11).status
    ).toBe('To Do');
  });

  it('deletes a task only after confirmation', async () => {
    await renderLoaded();

    fireEvent.click(
      button('Delete task Explore the TaskFlow dashboard')
    );

    const dialog = screen.getByRole('alertdialog');

    expect(mutationCalls()).toHaveLength(0);
    expect(records).toHaveLength(3);

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Delete task',
        exact: true
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('alertdialog')
      ).toBeNull();

      expect(
        screen.queryByRole('listitem', {
          name: 'Explore the TaskFlow dashboard'
        })
      ).toBeNull();
    });

    expect(records).toHaveLength(2);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/tasks/9',
      expect.objectContaining({
        method: 'DELETE'
      })
    );
  });

  it('preserves a task when deletion is cancelled', async () => {
    await renderLoaded();

    fireEvent.click(
      button('Delete task Explore the TaskFlow dashboard')
    );

    fireEvent.click(button('Cancel'));

    expect(
      screen.queryByRole('alertdialog')
    ).toBeNull();

    expect(
      taskRow('Explore the TaskFlow dashboard')
    ).toBeTruthy();

    expect(records).toHaveLength(3);
    expect(mutationCalls()).toHaveLength(0);
  });

  it('filters tasks using the selected project', async () => {
    await renderLoaded();

    fireEvent.click(button('Engineering'));

    await waitFor(() => {
      expect(
        taskRow('Configure monitoring')
      ).toBeTruthy();

      expect(
        screen.queryByRole('listitem', {
          name: 'Explore the TaskFlow dashboard'
        })
      ).toBeNull();

      expect(button('Add a task').disabled).toBe(false);
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('projectId=12'),
      expect.objectContaining({
        method: 'GET'
      })
    );

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(1);
  });

  it('preserves form input after a failed task creation', async () => {
    await renderLoaded();

    failNextMutation = true;

    const dialog = openTaskForm();

    fireEvent.change(titleInput(dialog), {
      target: { value: 'Retry deployment' }
    });

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Create task',
        exact: true
      })
    );

    await waitFor(() => {
      expect(
        within(dialog).getByRole('alert').textContent
      ).toContain('Task operation failed');

      expect(
        within(dialog).getByRole('button', {
          name: 'Create task',
          exact: true
        }).disabled
      ).toBe(false);
    });

    expect(titleInput(dialog).value).toBe(
      'Retry deployment'
    );

    expect(records).toHaveLength(3);
  });

  it('preserves a task after a failed deletion', async () => {
    await renderLoaded();

    failNextMutation = true;

    fireEvent.click(
      button('Delete task Explore the TaskFlow dashboard')
    );

    const dialog = screen.getByRole('alertdialog');

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Delete task',
        exact: true
      })
    );

    await waitFor(() => {
      expect(
        within(dialog).getByRole('alert').textContent
      ).toContain('Task operation failed');
    });

    expect(
      taskRow('Explore the TaskFlow dashboard')
    ).toBeTruthy();

    expect(records).toHaveLength(3);
    expect(screen.getByRole('alertdialog')).toBeTruthy();
  });

  it('preserves the original status after a failed update', async () => {
    await renderLoaded();

    failNextMutation = true;

    const name =
      'Status for Explore the TaskFlow dashboard';

    fireEvent.change(
      screen.getByRole('combobox', { name }),
      {
        target: { value: 'Completed' }
      }
    );

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Task operation failed');

      expect(button('Add a task').disabled).toBe(false);
    });

    expect(
      screen.getByRole('combobox', { name }).value
    ).toBe('To Do');

    expect(
      records.find(task => task.id === 9).status
    ).toBe('To Do');
  });

  it('recovers from an initial task loading failure', async () => {
    failNextRead = true;

    render(<App />);

    await screen.findByRole('heading', {
      name: 'Unable to load tasks'
    });

    expect(button('Add a task').disabled).toBe(true);

    fireEvent.click(button('Retry tasks'));

    await waitFor(() => {
      expect(button('Add a task').disabled).toBe(false);

      expect(
        taskRow('Explore the TaskFlow dashboard')
      ).toBeTruthy();
    });

    expect(
      screen.queryByRole('heading', {
        name: 'Unable to load tasks'
      })
    ).toBeNull();

    expect(mutationCalls()).toHaveLength(0);
  });

  it('does not submit a cancelled task creation form', async () => {
    await renderLoaded();

    const dialog = openTaskForm();

    fireEvent.change(titleInput(dialog), {
      target: { value: 'Discard this task' }
    });

    fireEvent.click(button('Cancel'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(records).toHaveLength(3);
    expect(mutationCalls()).toHaveLength(0);
  });
});

describe('App - server-side task filtering', () => {
  function taskRequests() {
    return fetchMock.mock.calls
      .filter(([url, options]) => {
        const request = new URL(
          url,
          'http://taskflow.test'
        );

        return (
          request.pathname === '/api/tasks' &&
          (options?.method ?? 'GET') === 'GET' &&
          request.searchParams.get('limit') !== '1'
        );
      })
      .map(([url]) =>
        new URL(url, 'http://taskflow.test')
      );
  }

  function latestFilters() {
    return taskRequests().at(-1).searchParams;
  }

  function searchInput() {
    return screen.getByRole('searchbox', {
      name: 'Search tasks'
    });
  }

  function prioritySelect() {
    return screen.getByRole('combobox', {
      name: 'Filter by priority'
    });
  }

  function sortSelect() {
    return screen.getByRole('combobox', {
      name: 'Sort tasks'
    });
  }

  function selectView(view) {
    const navigation = screen.getByRole(
      'navigation',
      { name: 'Task filters' }
    );

    fireEvent.click(
      within(navigation).getByRole('button', {
        name: new RegExp(`^${view}(?:\\s*\\d+)?$`, 'i')
      })
    );
  }

  function visibleTitles() {
    return screen.queryAllByRole('listitem')
      .map(row => row.getAttribute('aria-label'));
  }

  async function expectTitles(titles) {
    await waitFor(() => {
      expect(visibleTitles()).toEqual(titles);
      expect(button('Add a task').disabled).toBe(false);
    });
  }

  it('requests the default server-side task filters', async () => {
    await renderLoaded();

    expect(latestFilters().get('sortBy')).toBe(
      'createdAt'
    );

    expect(latestFilters().get('sortOrder')).toBe(
      'desc'
    );

    expect(latestFilters().get('page')).toBe('1');
    expect(latestFilters().get('limit')).toBe('20');
  });

  it('searches task titles through the backend API', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: 'dashboard' }
    });

    await expectTitles([
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().get('search')).toBe(
      'dashboard'
    );
  });

  it('searches task descriptions', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: 'application monitoring' }
    });

    await expectTitles([
      'Configure monitoring'
    ]);

    expect(latestFilters().get('search')).toBe(
      'application monitoring'
    );
  });

  it('supports case-insensitive search', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: 'MONITORING' }
    });

    await expectTitles([
      'Configure monitoring'
    ]);
  });

  it('normalizes whitespace in search requests', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: '  dashboard  ' }
    });

    await expectTitles([
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().get('search')).toBe(
      'dashboard'
    );
  });

  it('debounces rapid search input changes', async () => {
    await renderLoaded();

    const previousCount = taskRequests().length;

    for (const value of ['m', 'mo', 'mon', 'monitoring']) {
      fireEvent.change(searchInput(), {
        target: { value }
      });
    }

    expect(taskRequests()).toHaveLength(
      previousCount
    );

    await expectTitles([
      'Configure monitoring'
    ]);

    expect(taskRequests()).toHaveLength(
      previousCount + 1
    );

    expect(latestFilters().get('search')).toBe(
      'monitoring'
    );
  });

  it('restores all tasks when search is cleared', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: 'dashboard' }
    });

    await expectTitles([
      'Explore the TaskFlow dashboard'
    ]);

    fireEvent.click(button('Clear search'));

    await expectTitles([
      'Take a short break',
      'Configure monitoring',
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().has('search')).toBe(false);
  });

  it('displays an empty state for unmatched searches', async () => {
    await renderLoaded();

    fireEvent.change(searchInput(), {
      target: { value: 'nonexistent-task-xyz' }
    });

    await screen.findByRole('heading', {
      name: 'No matching tasks'
    });

    expect(visibleTitles()).toEqual([]);

    expect(latestFilters().get('search')).toBe(
      'nonexistent-task-xyz'
    );
  });

  it.each([
    ['To Do', 'Explore the TaskFlow dashboard'],
    ['In Progress', 'Configure monitoring'],
    ['Completed', 'Take a short break']
  ])('filters tasks by %s status', async (status, title) => {
    await renderLoaded();

    selectView(status);

    await expectTitles([title]);

    expect(latestFilters().get('status')).toBe(status);
  });

  it('clears the status filter when selecting All tasks', async () => {
    await renderLoaded();

    selectView('Completed');

    await expectTitles(['Take a short break']);

    selectView('All tasks');

    await expectTitles([
      'Take a short break',
      'Configure monitoring',
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().has('status')).toBe(false);
  });

  it.each([
    ['Low', 'Take a short break'],
    ['Medium', 'Explore the TaskFlow dashboard'],
    ['High', 'Configure monitoring']
  ])('filters tasks by %s priority', async (priority, title) => {
    await renderLoaded();

    fireEvent.change(prioritySelect(), {
      target: { value: priority }
    });

    await expectTitles([title]);

    expect(latestFilters().get('priority')).toBe(
      priority
    );
  });

  it('clears the selected priority filter', async () => {
    await renderLoaded();

    fireEvent.change(prioritySelect(), {
      target: { value: 'High' }
    });

    await expectTitles(['Configure monitoring']);

    fireEvent.change(prioritySelect(), {
      target: { value: 'All priorities' }
    });

    await expectTitles([
      'Take a short break',
      'Configure monitoring',
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().has('priority')).toBe(false);
  });

  it('combines status, priority and search filters', async () => {
    await renderLoaded();

    selectView('In Progress');

    fireEvent.change(prioritySelect(), {
      target: { value: 'High' }
    });

    fireEvent.change(searchInput(), {
      target: { value: 'monitoring' }
    });

    await waitFor(() => {
      expect(latestFilters().get('search')).toBe(
        'monitoring'
      );
    });

    await expectTitles(['Configure monitoring']);

    expect(latestFilters().get('status')).toBe(
      'In Progress'
    );

    expect(latestFilters().get('priority')).toBe(
      'High'
    );
  });

  it('combines project selection with priority filtering', async () => {
    await renderLoaded();

    fireEvent.click(button('Personal'));

    fireEvent.change(prioritySelect(), {
      target: { value: 'Low' }
    });

    await expectTitles(['Take a short break']);

    expect(latestFilters().get('projectId')).toBe('11');

    expect(latestFilters().get('priority')).toBe('Low');
  });

  it('requests tasks due on the current local date', async () => {
    const now = new Date();

    const today = [
      String(now.getFullYear()).padStart(4, '0'),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0')
    ].join('-');

    records[0].dueDate = today;

    await renderLoaded();

    selectView('Due today');

    await expectTitles([
      'Explore the TaskFlow dashboard'
    ]);

    expect(latestFilters().get('dueDate')).toBe(today);
  });

  it.each([
    ['newest', 'createdAt', 'desc'],
    ['oldest', 'createdAt', 'asc'],
    ['updated', 'updatedAt', 'desc'],
    ['dueDate', 'dueDate', 'asc'],
    ['title', 'title', 'asc'],
    ['priority', 'priority', 'desc']
  ])('requests the correct %s sorting parameters',
    async (sort, sortBy, sortOrder) => {
      await renderLoaded();

      fireEvent.change(sortSelect(), {
        target: { value: sort }
      });

      await waitFor(() => {
        expect(latestFilters().get('sortBy')).toBe(
          sortBy
        );

        expect(latestFilters().get('sortOrder')).toBe(
          sortOrder
        );

        expect(button('Add a task').disabled).toBe(
          false
        );
      });
    }
  );

  it('displays tasks in server-provided priority order', async () => {
    await renderLoaded();

    fireEvent.change(sortSelect(), {
      target: { value: 'priority' }
    });

    await expectTitles([
      'Configure monitoring',
      'Explore the TaskFlow dashboard',
      'Take a short break'
    ]);
  });

  it('displays tasks in server-provided title order', async () => {
    await renderLoaded();

    fireEvent.change(sortSelect(), {
      target: { value: 'title' }
    });

    await expectTitles([
      'Configure monitoring',
      'Explore the TaskFlow dashboard',
      'Take a short break'
    ]);
  });

  it('does not modify task records while filtering', async () => {
    await renderLoaded();

    fireEvent.change(prioritySelect(), {
      target: { value: 'High' }
    });

    await expectTitles(['Configure monitoring']);

    expect(records).toEqual(initialTasks);
    expect(mutationCalls()).toHaveLength(0);
  });
});
