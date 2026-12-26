import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import {
  ProjectNavigation
} from '../../src/components/ProjectNavigation.jsx';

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

function renderNavigation(overrides = {}) {
  const props = {
    projects: [personal, engineering],
    selectedProjectId: null,
    loading: false,
    mutating: false,
    error: null,
    canMutate: true,
    onSelectProject: vi.fn(),
    onCreateProject: vi.fn(),
    onEditProject: vi.fn(),
    onDeleteProject: vi.fn(),
    onRefresh: vi.fn(),
    ...overrides
  };

  const view = render(
    <ProjectNavigation {...props} />
  );

  return {
    ...view,
    ...props
  };
}

function button(name) {
  return screen.getByRole('button', {
    name,
    exact: true
  });
}

describe('ProjectNavigation - rendering and selection', () => {
  it('renders the available projects', () => {
    renderNavigation();

    expect(
      screen.getByRole('navigation', {
        name: 'Projects'
      })
    ).toBeTruthy();

    expect(button('Personal')).toBeTruthy();
    expect(button('Engineering')).toBeTruthy();
  });

  it('indicates the currently selected project', () => {
    renderNavigation({
      selectedProjectId: personal.id
    });

    expect(
      button('Personal').getAttribute('aria-pressed')
    ).toBe('true');

    expect(
      button('Engineering').getAttribute('aria-pressed')
    ).toBe('false');

    expect(
      button('Personal')
        .closest('.project-nav-row')
        .classList.contains('active')
    ).toBe(true);
  });

  it('passes the selected project ID to the parent', () => {
    const {
      onSelectProject
    } = renderNavigation();

    fireEvent.click(button('Engineering'));

    expect(onSelectProject).toHaveBeenCalledTimes(1);

    expect(onSelectProject).toHaveBeenCalledWith(
      engineering.id
    );
  });
});

describe('ProjectNavigation - action callbacks', () => {
  it('requests project creation', () => {
    const {
      onCreateProject
    } = renderNavigation();

    fireEvent.click(button('Create project'));

    expect(onCreateProject).toHaveBeenCalledTimes(1);
  });

  it('passes the correct project for editing', () => {
    const {
      onEditProject,
      onSelectProject
    } = renderNavigation();

    fireEvent.click(
      button('Edit project Engineering')
    );

    expect(onEditProject).toHaveBeenCalledTimes(1);

    expect(onEditProject).toHaveBeenCalledWith(
      engineering
    );

    expect(onSelectProject).not.toHaveBeenCalled();
  });

  it('passes the correct project for deletion', () => {
    const {
      onDeleteProject,
      onSelectProject
    } = renderNavigation();

    fireEvent.click(
      button('Delete project Personal')
    );

    expect(onDeleteProject).toHaveBeenCalledTimes(1);

    expect(onDeleteProject).toHaveBeenCalledWith(
      personal
    );

    expect(onSelectProject).not.toHaveBeenCalled();
  });

  it('requests a project list refresh', () => {
    const {
      onRefresh
    } = renderNavigation();

    fireEvent.click(button('Refresh projects'));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('ProjectNavigation - loading state', () => {
  it('displays loading feedback and busy state', () => {
    renderNavigation({
      projects: [],
      loading: true
    });

    expect(
      screen.getByRole('status').textContent
    ).toContain('Loading projects');

    expect(
      screen.getByRole('region', {
        name: 'Project management'
      }).getAttribute('aria-busy')
    ).toBe('true');

    expect(
      screen.queryByText('No projects yet.')
    ).toBeNull();
  });

  it('disables conflicting actions while loading', () => {
    const {
      onCreateProject,
      onRefresh,
      onEditProject,
      onDeleteProject
    } = renderNavigation({
      loading: true
    });

    const actions = [
      button('Create project'),
      button('Refresh projects'),
      button('Edit project Personal'),
      button('Delete project Personal')
    ];

    for (const action of actions) {
      expect(action.disabled).toBe(true);
      fireEvent.click(action);
    }

    expect(onCreateProject).not.toHaveBeenCalled();
    expect(onRefresh).not.toHaveBeenCalled();
    expect(onEditProject).not.toHaveBeenCalled();
    expect(onDeleteProject).not.toHaveBeenCalled();
  });
});

describe('ProjectNavigation - empty state', () => {
  it('displays an empty state when no projects exist', () => {
    renderNavigation({
      projects: []
    });

    expect(
      screen.getByText('No projects yet.')
    ).toBeTruthy();

    expect(
      screen.queryByRole('navigation', {
        name: 'Projects'
      })
    ).toBeNull();
  });

  it('supports creation from the empty state', () => {
    const {
      onCreateProject
    } = renderNavigation({
      projects: []
    });

    fireEvent.click(
      button('Create your first project')
    );

    expect(onCreateProject).toHaveBeenCalledTimes(1);
  });
});

describe('ProjectNavigation - error handling', () => {
  it('displays a backend error instead of the empty state', () => {
    renderNavigation({
      projects: [],
      error: new Error('Unable to retrieve projects')
    });

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Unable to retrieve projects');

    expect(
      screen.queryByText('No projects yet.')
    ).toBeNull();
  });

  it('allows retrying a failed request', () => {
    const {
      onRefresh
    } = renderNavigation({
      projects: [],
      canMutate: false,
      error: new Error('Network unavailable')
    });

    expect(button('Retry').disabled).toBe(false);

    fireEvent.click(button('Retry'));

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('ProjectNavigation - mutation protection', () => {
  it('disables conflicting actions during a mutation', () => {
    renderNavigation({
      mutating: true
    });

    const actions = [
      button('Create project'),
      button('Refresh projects'),
      button('Edit project Personal'),
      button('Delete project Personal'),
      button('Edit project Engineering'),
      button('Delete project Engineering')
    ];

    for (const action of actions) {
      expect(action.disabled).toBe(true);
    }

    expect(
      screen.getByRole('region', {
        name: 'Project management'
      }).getAttribute('aria-busy')
    ).toBe('true');
  });

  it('prevents mutations before project data is available', () => {
    const {
      onCreateProject,
      onEditProject,
      onDeleteProject
    } = renderNavigation({
      canMutate: false
    });

    const actions = [
      button('Create project'),
      button('Edit project Personal'),
      button('Delete project Personal')
    ];

    for (const action of actions) {
      expect(action.disabled).toBe(true);
      fireEvent.click(action);
    }

    expect(onCreateProject).not.toHaveBeenCalled();
    expect(onEditProject).not.toHaveBeenCalled();
    expect(onDeleteProject).not.toHaveBeenCalled();

    expect(
      button('Refresh projects').disabled
    ).toBe(false);
  });

  it('restores action availability when mutations are allowed', () => {
    const {
      rerender,
      ...view
    } = renderNavigation({
      canMutate: false
    });

    expect(
      button('Create project').disabled
    ).toBe(true);

    rerender(
      <ProjectNavigation
        projects={[personal, engineering]}
        canMutate={true}
        onSelectProject={view.onSelectProject}
        onCreateProject={view.onCreateProject}
        onEditProject={view.onEditProject}
        onDeleteProject={view.onDeleteProject}
        onRefresh={view.onRefresh}
      />
    );

    expect(
      button('Create project').disabled
    ).toBe(false);

    expect(
      button('Edit project Personal').disabled
    ).toBe(false);

    expect(
      button('Delete project Personal').disabled
    ).toBe(false);

    fireEvent.click(button('Create project'));

    expect(
      view.onCreateProject
    ).toHaveBeenCalledTimes(1);
  });
});
