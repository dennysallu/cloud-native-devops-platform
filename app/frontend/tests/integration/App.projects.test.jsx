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

const personal = {
  id: 11,
  name: 'Personal',
  description: 'Personal tasks'
};

const engineering = {
  id: 12,
  name: 'Engineering',
  description: 'Infrastructure tasks'
};

let fetchMock;
let taskFetchMock;

const demoTask = {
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

function response(data, status = 200) {
  return new Response(
    status === 204 ? null : JSON.stringify(data),
    {
      status,
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': 'app-integration-test'
      }
    }
  );
}

function button(name) {
  return screen.getByRole('button', {
    name,
    exact: true
  });
}

function navigation() {
  return screen.getByRole('region', {
    name: 'Project management'
  });
}

async function renderLoaded(projects = [personal]) {
  fetchMock.mockResolvedValueOnce(
    response({ data: projects })
  );

  const view = render(<App />);

  await waitFor(() => {
    expect(button('Create project').disabled).toBe(false);
    expect(button('Add a task').disabled).toBe(false);
  });

  return view;
}

function openCreateDialog() {
  fireEvent.click(button('Create project'));

  return screen.getByRole('dialog');
}

function projectNameInput() {
  return within(
    screen.getByRole('dialog')
  ).getByRole('textbox', {
    name: /project name/i
  });
}

beforeEach(() => {
  fetchMock = vi.fn();

  taskFetchMock = vi.fn(async (url, options = {}) => {
    const request = new URL(
      url,
      'http://taskflow.test'
    );

    const method = options.method ?? 'GET';

    if (
      request.pathname !== '/api/tasks' ||
      method !== 'GET'
    ) {
      throw new Error(
        `Unexpected task request: ${method} ${url}`
      );
    }

    const projectId =
      request.searchParams.get('projectId');

    const page = Number(
      request.searchParams.get('page') ?? 1
    );

    const limit = Number(
      request.searchParams.get('limit') ?? 20
    );

    const status = request.searchParams.get('status');
    const dueDate = request.searchParams.get('dueDate');

    const records = [demoTask].filter(task =>
      (projectId === null ||
        task.projectId === Number(projectId)) &&
      (!status || task.status === status) &&
      (!dueDate || task.dueDate === dueDate)
    );

    const total = records.length;

    return response({
      data: records.slice(
        (page - 1) * limit,
        page * limit
      ),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  });

  vi.stubGlobal('fetch', (url, options) => {
    const request = new URL(
      url,
      'http://taskflow.test'
    );

    if (
      request.pathname === '/api/projects' ||
      request.pathname.startsWith('/api/projects/')
    ) {
      return fetchMock(url, options);
    }

    if (
      request.pathname === '/api/tasks' ||
      request.pathname.startsWith('/api/tasks/')
    ) {
      return taskFetchMock(url, options);
    }

    throw new Error(
      `Unexpected API endpoint: ${url}`
    );
  });
});

describe('App - project management integration', () => {
  it('loads backend projects into the sidebar', async () => {
    await renderLoaded();

    expect(
      within(navigation()).getByRole('button', {
        name: 'Personal',
        exact: true
      })
    ).toBeTruthy();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects',
      expect.objectContaining({
        method: 'GET'
      })
    );
  });

  it('creates a project through the application form', async () => {
    await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      response({ data: engineering }, 201)
    );

    const dialog = openCreateDialog();

    fireEvent.change(projectNameInput(), {
      target: { value: 'Engineering' }
    });

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Create project',
        exact: true
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    expect(button('Engineering')).toBeTruthy();

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Engineering',
          description: ''
        })
      })
    );
  });

  it('edits a project through the application form', async () => {
    await renderLoaded();

    const updated = {
      ...personal,
      name: 'Personal workspace'
    };

    fetchMock.mockResolvedValueOnce(
      response({ data: updated })
    );

    fireEvent.click(button('Edit project Personal'));

    expect(projectNameInput().value).toBe('Personal');

    fireEvent.change(projectNameInput(), {
      target: { value: 'Personal workspace' }
    });

    fireEvent.click(button('Save changes'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    expect(button('Personal workspace')).toBeTruthy();

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects/11',
      expect.objectContaining({
        method: 'PATCH'
      })
    );
  });

  it('deletes a project after confirmation', async () => {
    await renderLoaded([personal, engineering]);

    fetchMock.mockResolvedValueOnce(
      response(null, 204)
    );

    fireEvent.click(button('Delete project Engineering'));

    fireEvent.click(
      within(
        screen.getByRole('alertdialog')
      ).getByRole('button', {
        name: 'Delete project',
        exact: true
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('alertdialog')
      ).toBeNull();
    });

    expect(
      screen.queryByRole('button', {
        name: 'Engineering',
        exact: true
      })
    ).toBeNull();

    expect(button('Personal')).toBeTruthy();

    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/projects/12',
      expect.objectContaining({
        method: 'DELETE'
      })
    );
  });

  it('does not delete a project when confirmation is cancelled', async () => {
    await renderLoaded();

    fireEvent.click(button('Delete project Personal'));

    fireEvent.click(button('Cancel'));

    expect(
      screen.queryByRole('alertdialog')
    ).toBeNull();

    expect(button('Personal')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('preserves a project when deletion is rejected', async () => {
    await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      response({
        error: {
          code: 'PROJECT_HAS_TASKS',
          message: 'Project contains tasks'
        }
      }, 409)
    );

    fireEvent.click(button('Delete project Personal'));

    fireEvent.click(button('Delete project'));

    const alert = await within(
      screen.getByRole('alertdialog')
    ).findByRole('alert');

    expect(alert.textContent).toContain(
      'Project contains tasks'
    );

    expect(button('Personal')).toBeTruthy();

    expect(
      screen.getByRole('alertdialog')
    ).toBeTruthy();
  });

  it('preserves form input after a duplicate-name conflict', async () => {
    await renderLoaded();

    fetchMock.mockResolvedValueOnce(
      response({
        error: {
          code: 'PROJECT_NAME_CONFLICT',
          message: 'Project name already exists'
        }
      }, 409)
    );

    const dialog = openCreateDialog();

    fireEvent.change(projectNameInput(), {
      target: { value: 'Personal' }
    });

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Create project',
        exact: true
      })
    );

    const alert = await within(dialog).findByRole('alert');

    expect(alert.textContent).toContain(
      'Project name already exists'
    );

    expect(projectNameInput().value).toBe('Personal');
  });

  it('recovers from an initial project loading failure', async () => {
    fetchMock.mockRejectedValueOnce(
      new TypeError('Network unavailable')
    );

    render(<App />);

    await within(navigation()).findByRole('alert');

    expect(button('Create project').disabled).toBe(true);

    fetchMock.mockResolvedValueOnce(
      response({ data: [personal] })
    );

    fireEvent.click(button('Retry'));

    await waitFor(() => {
      expect(button('Create project').disabled).toBe(false);
    });

    expect(button('Personal')).toBeTruthy();
  });

  it('updates the selected project in the sidebar', async () => {
    await renderLoaded([personal, engineering]);

    fireEvent.click(button('Engineering'));

    expect(
      button('Engineering').getAttribute('aria-pressed')
    ).toBe('true');

    await waitFor(() => {
      expect(taskFetchMock).toHaveBeenCalledWith(
        expect.stringContaining('projectId=12'),
        expect.objectContaining({
          method: 'GET'
        })
      );
    });

    fireEvent.click(button('Personal'));

    expect(
      button('Personal').getAttribute('aria-pressed')
    ).toBe('true');

    expect(
      button('Engineering').getAttribute('aria-pressed')
    ).toBe('false');

    await waitFor(() => {
      expect(taskFetchMock).toHaveBeenCalledWith(
        expect.stringContaining('projectId=11'),
        expect.objectContaining({
          method: 'GET'
        })
      );

      expect(
        screen.getByText(demoTask.title)
      ).toBeTruthy();
    });
  });

  it('clears project selection when switching to workspace tasks', async () => {
    await renderLoaded();

    fireEvent.click(button('Personal'));

    fireEvent.click(
      within(
        screen.getByRole('navigation', {
          name: 'Task filters'
        })
      ).getByRole('button', {
        name: /all tasks/i
      })
    );

    expect(
      button('Personal').getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('clears selection when a refresh removes the selected project', async () => {
    await renderLoaded([personal, engineering]);

    fireEvent.click(button('Engineering'));

    fetchMock.mockResolvedValueOnce(
      response({ data: [personal] })
    );

    fireEvent.click(button('Refresh projects'));

    await waitFor(() => {
      expect(
        screen.queryByRole('button', {
          name: 'Engineering',
          exact: true
        })
      ).toBeNull();
    });

    expect(
      button('Personal').getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('loads API-backed tasks and prevents overlapping dialogs', async () => {
    await renderLoaded();

    expect(
      screen.getByText('Explore the TaskFlow dashboard')
    ).toBeTruthy();

    fireEvent.click(button('Add a task'));

    expect(
      screen.getByRole('dialog')
    ).toBeTruthy();

    expect(button('Create project').disabled).toBe(true);

    fireEvent.click(button('Create project'));

    expect(
      screen.getAllByRole('dialog')
    ).toHaveLength(1);

    fireEvent.click(button('Cancel'));

    expect(button('Create project').disabled).toBe(false);

    openCreateDialog();

    fireEvent.click(button('Add a task'));

    expect(
      screen.getAllByRole('dialog')
    ).toHaveLength(1);
  });
});
