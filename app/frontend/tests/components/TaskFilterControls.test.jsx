import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';

import {
  TaskFilterControls
} from '../../src/components/TaskFilterControls.jsx';

function renderControls(overrides = {}) {
  const props = {
    query: '',
    priority: 'All priorities',
    sort: 'newest',
    view: 'All tasks',
    disabled: false,
    onSearchChange: vi.fn(),
    onPriorityChange: vi.fn(),
    onSortChange: vi.fn(),
    ...overrides
  };

  const result = render(
    <TaskFilterControls {...props} />
  );

  return {
    ...result,
    props
  };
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

describe('TaskFilterControls - rendering', () => {
  it('renders an accessible filter controls group', () => {
    renderControls();

    expect(
      screen.getByRole('group', {
        name: 'Task filter controls'
      })
    ).toBeTruthy();
  });

  it('renders the search input', () => {
    renderControls();

    expect(searchInput()).toBeTruthy();
  });

  it('renders the search placeholder', () => {
    renderControls();

    expect(searchInput().placeholder)
      .toBe('Search tasks...');
  });

  it('limits search input to 120 characters', () => {
    renderControls();

    expect(searchInput().maxLength).toBe(120);
  });

  it('renders the priority selector', () => {
    renderControls();

    expect(prioritySelect()).toBeTruthy();
  });

  it('renders the sorting selector', () => {
    renderControls();

    expect(sortSelect()).toBeTruthy();
  });

  it('displays the default filter view', () => {
    renderControls();

    expect(
      screen.getByText('All tasks')
    ).toBeTruthy();
  });

  it('displays the selected project view', () => {
    renderControls({
      view: 'Engineering'
    });

    expect(
      screen.getByText('Engineering')
    ).toBeTruthy();
  });

  it('provides sensible default values', () => {
    render(<TaskFilterControls />);

    expect(searchInput().value).toBe('');
    expect(prioritySelect().value)
      .toBe('All priorities');
    expect(sortSelect().value).toBe('newest');
  });
});

describe('TaskFilterControls - search', () => {
  it('displays the current search value', () => {
    renderControls({
      query: 'deployment'
    });

    expect(searchInput().value)
      .toBe('deployment');
  });

  it('reports search input changes', () => {
    const { props } = renderControls();

    fireEvent.change(searchInput(), {
      target: {
        value: 'Docker'
      }
    });

    expect(props.onSearchChange)
      .toHaveBeenCalledTimes(1);

    expect(props.onSearchChange)
      .toHaveBeenCalledWith('Docker');
  });

  it('preserves special characters in search input', () => {
    const { props } = renderControls();

    fireEvent.change(searchInput(), {
      target: {
        value: 'C++ & Docker'
      }
    });

    expect(props.onSearchChange)
      .toHaveBeenCalledWith('C++ & Docker');
  });

  it('does not render a clear button for empty search', () => {
    renderControls();

    expect(
      screen.queryByRole('button', {
        name: 'Clear search'
      })
    ).toBeNull();
  });

  it('renders a clear button for non-empty search', () => {
    renderControls({
      query: 'deployment'
    });

    expect(
      screen.getByRole('button', {
        name: 'Clear search'
      })
    ).toBeTruthy();
  });

  it('reports an empty value when search is cleared', () => {
    const { props } = renderControls({
      query: 'deployment'
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clear search'
      })
    );

    expect(props.onSearchChange)
      .toHaveBeenCalledTimes(1);

    expect(props.onSearchChange)
      .toHaveBeenCalledWith('');
  });

  it('reflects externally updated search values', () => {
    const {
      props,
      rerender
    } = renderControls({
      query: 'old'
    });

    rerender(
      <TaskFilterControls
        {...props}
        query="new"
      />
    );

    expect(searchInput().value).toBe('new');
  });
});

describe('TaskFilterControls - priority', () => {
  it('renders all supported priority options', () => {
    renderControls();

    const options = within(
      prioritySelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.value)
    ).toEqual([
      'All priorities',
      'Low',
      'Medium',
      'High'
    ]);
  });

  it('displays the selected priority', () => {
    renderControls({
      priority: 'High'
    });

    expect(prioritySelect().value)
      .toBe('High');
  });

  it.each([
    'Low',
    'Medium',
    'High'
  ])('reports selection of %s priority', priority => {
    const { props } = renderControls();

    fireEvent.change(prioritySelect(), {
      target: {
        value: priority
      }
    });

    expect(props.onPriorityChange)
      .toHaveBeenCalledTimes(1);

    expect(props.onPriorityChange)
      .toHaveBeenCalledWith(priority);
  });

  it('supports clearing the priority filter', () => {
    const { props } = renderControls({
      priority: 'High'
    });

    fireEvent.change(prioritySelect(), {
      target: {
        value: 'All priorities'
      }
    });

    expect(props.onPriorityChange)
      .toHaveBeenCalledWith('All priorities');
  });
});

describe('TaskFilterControls - sorting', () => {
  it('renders all six sorting options', () => {
    renderControls();

    const options = within(
      sortSelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.value)
    ).toEqual([
      'newest',
      'oldest',
      'updated',
      'dueDate',
      'title',
      'priority'
    ]);
  });

  it('provides readable sorting option labels', () => {
    renderControls();

    const options = within(
      sortSelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.textContent)
    ).toEqual([
      'Newest first',
      'Oldest first',
      'Recently updated',
      'Due date',
      'Title (A-Z)',
      'Highest priority first'
    ]);
  });

  it('displays the selected sorting option', () => {
    renderControls({
      sort: 'priority'
    });

    expect(sortSelect().value)
      .toBe('priority');
  });

  it.each([
    'oldest',
    'updated',
    'dueDate',
    'title',
    'priority'
  ])('reports selection of %s sorting', sort => {
    const { props } = renderControls();

    fireEvent.change(sortSelect(), {
      target: {
        value: sort
      }
    });

    expect(props.onSortChange)
      .toHaveBeenCalledTimes(1);

    expect(props.onSortChange)
      .toHaveBeenCalledWith(sort);
  });

  it('supports restoring default sorting', () => {
    const { props } = renderControls({
      sort: 'priority'
    });

    fireEvent.change(sortSelect(), {
      target: {
        value: 'newest'
      }
    });

    expect(props.onSortChange)
      .toHaveBeenCalledWith('newest');
  });
});

describe('TaskFilterControls - disabled state', () => {
  it('enables controls by default', () => {
    renderControls();

    expect(searchInput().disabled).toBe(false);
    expect(prioritySelect().disabled).toBe(false);
    expect(sortSelect().disabled).toBe(false);
  });

  it('disables search when requested', () => {
    renderControls({
      disabled: true
    });

    expect(searchInput().disabled).toBe(true);
  });

  it('disables priority selection when requested', () => {
    renderControls({
      disabled: true
    });

    expect(prioritySelect().disabled).toBe(true);
  });

  it('disables sorting when requested', () => {
    renderControls({
      disabled: true
    });

    expect(sortSelect().disabled).toBe(true);
  });

  it('disables the clear search button', () => {
    renderControls({
      query: 'Docker',
      disabled: true
    });

    expect(
      screen.getByRole('button', {
        name: 'Clear search'
      }).disabled
    ).toBe(true);
  });

  it('prevents clearing search through a disabled button', () => {
    const { props } = renderControls({
      query: 'Docker',
      disabled: true
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Clear search'
      })
    );

    expect(props.onSearchChange)
      .not.toHaveBeenCalled();
  });

  it('reenables controls when disabled state is removed', () => {
    const {
      props,
      rerender
    } = renderControls({
      disabled: true
    });

    rerender(
      <TaskFilterControls
        {...props}
        disabled={false}
      />
    );

    expect(searchInput().disabled).toBe(false);
    expect(prioritySelect().disabled).toBe(false);
    expect(sortSelect().disabled).toBe(false);
  });
});

describe('TaskFilterControls - callback isolation', () => {
  it('does not invoke other callbacks during search', () => {
    const { props } = renderControls();

    fireEvent.change(searchInput(), {
      target: {
        value: 'Docker'
      }
    });

    expect(props.onPriorityChange)
      .not.toHaveBeenCalled();

    expect(props.onSortChange)
      .not.toHaveBeenCalled();
  });

  it('does not invoke other callbacks during priority changes', () => {
    const { props } = renderControls();

    fireEvent.change(prioritySelect(), {
      target: {
        value: 'High'
      }
    });

    expect(props.onSearchChange)
      .not.toHaveBeenCalled();

    expect(props.onSortChange)
      .not.toHaveBeenCalled();
  });

  it('does not invoke other callbacks during sorting changes', () => {
    const { props } = renderControls();

    fireEvent.change(sortSelect(), {
      target: {
        value: 'oldest'
      }
    });

    expect(props.onSearchChange)
      .not.toHaveBeenCalled();

    expect(props.onPriorityChange)
      .not.toHaveBeenCalled();
  });

  it('does not invoke callbacks during initial rendering', () => {
    const { props } = renderControls();

    expect(props.onSearchChange)
      .not.toHaveBeenCalled();

    expect(props.onPriorityChange)
      .not.toHaveBeenCalled();

    expect(props.onSortChange)
      .not.toHaveBeenCalled();
  });
});
