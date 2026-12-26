import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  render,
  screen,
  within,
  fireEvent
} from '@testing-library/react';

import {
  TaskList
} from '../../src/components/TaskList.jsx';

import {
  formatDueDate
} from '../../src/utils/dates.js';

const TODAY = '2026-12-26';

const todoTask = {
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

const inProgressTask = {
  id: 10,
  projectId: 12,
  projectName: 'Engineering',
  title: 'Configure monitoring',
  description: 'Deploy Prometheus and Grafana.',
  priority: 'High',
  status: 'In Progress',
  dueDate: '2026-12-25',
  createdAt: '2026-12-26T13:42:57.915Z',
  updatedAt: '2026-12-26T13:42:57.915Z'
};

const completedTask = {
  id: 11,
  projectId: 11,
  projectName: 'Personal',
  title: 'Take a short break',
  description: 'A little reset goes a long way.',
  priority: 'Low',
  status: 'Completed',
  dueDate: '2026-12-24',
  createdAt: '2026-12-26T13:42:56.915Z',
  updatedAt: '2026-12-26T13:42:56.915Z'
};

const tasks = [
  todoTask,
  inProgressTask,
  completedTask
];

function renderTaskList(overrides = {}) {
  const props = {
    tasks,
    today: TODAY,
    loading: false,
    mutating: false,
    disabled: false,
    onEditTask: vi.fn(),
    onDeleteTask: vi.fn(),
    onStatusChange: vi.fn(),
    ...overrides
  };

  const view = render(
    <TaskList {...props} />
  );

  return {
    ...view,
    props
  };
}

function getTaskRow(task) {
  return screen.getByRole('listitem', {
    name: task.title
  });
}

function getStatusSelect(task) {
  return within(
    getTaskRow(task)
  ).getByRole('combobox', {
    name: `Status for ${task.title}`
  });
}

function getCompletionButton(task) {
  const action =
    task.status === 'Completed'
      ? 'Reopen'
      : 'Complete';

  return within(
    getTaskRow(task)
  ).getByRole('button', {
    name: `${action} task ${task.title}`
  });
}

describe('TaskList - rendering and data presentation', () => {
  it('renders an accessible task list', () => {
    renderTaskList();

    expect(
      screen.getByRole('list', {
        name: 'Tasks'
      })
    ).toBeTruthy();
  });

  it('renders all supplied task records', () => {
    renderTaskList();

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(3);
  });

  it('renders an empty list when no tasks exist', () => {
    renderTaskList({
      tasks: []
    });

    expect(
      screen.getByRole('list', {
        name: 'Tasks'
      })
    ).toBeTruthy();

    expect(
      screen.queryAllByRole('listitem')
    ).toHaveLength(0);
  });

  it('supports an omitted tasks property', () => {
    renderTaskList({
      tasks: undefined
    });

    expect(
      screen.queryAllByRole('listitem')
    ).toHaveLength(0);
  });

  it('preserves the ordering supplied by the backend', () => {
    renderTaskList({
      tasks: [
        completedTask,
        todoTask,
        inProgressTask
      ]
    });

    const titles = screen
      .getAllByRole('listitem')
      .map(row =>
        within(row).getByRole('heading').textContent
      );

    expect(titles).toEqual([
      completedTask.title,
      todoTask.title,
      inProgressTask.title
    ]);
  });

  it.each(tasks)(
    'renders the title for task $id',
    task => {
      renderTaskList();

      expect(
        within(getTaskRow(task)).getByRole(
          'heading',
          { name: task.title }
        )
      ).toBeTruthy();
    }
  );

  it.each(tasks)(
    'renders the description for task $id',
    task => {
      renderTaskList();

      expect(
        within(getTaskRow(task)).getByText(
          task.description
        )
      ).toBeTruthy();
    }
  );

  it('omits the description when it is empty', () => {
    const task = {
      ...todoTask,
      description: ''
    };

    renderTaskList({
      tasks: [task]
    });

    expect(
      getTaskRow(task).querySelector('.task-copy p')
    ).toBeNull();
  });

  it.each(tasks)(
    'renders the project name for task $id',
    task => {
      renderTaskList();

      expect(
        within(getTaskRow(task)).getByText(
          task.projectName
        )
      ).toBeTruthy();
    }
  );

  it('omits unavailable project metadata', () => {
    const task = {
      ...todoTask,
      projectName: null
    };

    renderTaskList({
      tasks: [task]
    });

    expect(
      getTaskRow(task).querySelector('.task-project')
    ).toBeNull();
  });

  it.each([
    [todoTask, 'priority-medium'],
    [inProgressTask, 'priority-high'],
    [completedTask, 'priority-low']
  ])(
    'renders the correct priority class: %s',
    (task, expectedClass) => {
      renderTaskList();

      const priority = within(
        getTaskRow(task)
      ).getByText(task.priority);

      expect(
        priority.classList.contains(expectedClass)
      ).toBe(true);

      expect(
        priority.getAttribute('aria-label')
      ).toBe(`Priority: ${task.priority}`);
    }
  );

  it.each([
    [todoTask, 'status-todo'],
    [inProgressTask, 'status-in-progress'],
    [completedTask, 'status-completed']
  ])(
    'renders the server-confirmed status: %s',
    (task, expectedClass) => {
      renderTaskList();

      const select = getStatusSelect(task);

      expect(select.value).toBe(task.status);

      expect(
        select.classList.contains(expectedClass)
      ).toBe(true);
    }
  );

  it('provides all three supported status options', () => {
    renderTaskList();

    const options = Array.from(
      getStatusSelect(todoTask).options
    ).map(option => option.value);

    expect(options).toEqual([
      'To Do',
      'In Progress',
      'Completed'
    ]);
  });

  it('applies completed styling to completed tasks', () => {
    renderTaskList();

    expect(
      getTaskRow(completedTask)
        .classList.contains('is-complete')
    ).toBe(true);
  });

  it('does not apply completed styling to unfinished tasks', () => {
    renderTaskList();

    expect(
      getTaskRow(todoTask)
        .classList.contains('is-complete')
    ).toBe(false);

    expect(
      getTaskRow(inProgressTask)
        .classList.contains('is-complete')
    ).toBe(false);
  });

  it('exposes the correct completion button state', () => {
    renderTaskList();

    expect(
      getCompletionButton(todoTask)
        .getAttribute('aria-pressed')
    ).toBe('false');

    expect(
      getCompletionButton(inProgressTask)
        .getAttribute('aria-pressed')
    ).toBe('false');

    expect(
      getCompletionButton(completedTask)
        .getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('renders a calendar-safe due-date label', () => {
    renderTaskList();

    const time = getTaskRow(
      inProgressTask
    ).querySelector('time');

    expect(time).not.toBeNull();

    expect(
      time.getAttribute('datetime')
    ).toBe(inProgressTask.dueDate);

    expect(time.textContent).toBe(
      formatDueDate(inProgressTask.dueDate)
    );
  });

  it('omits due-date metadata for a null due date', () => {
    renderTaskList();

    expect(
      getTaskRow(todoTask).querySelector('.due-date')
    ).toBeNull();
  });

  it('omits due-date metadata for an invalid date', () => {
    const task = {
      ...todoTask,
      dueDate: '2027-02-30'
    };

    renderTaskList({
      tasks: [task]
    });

    expect(
      getTaskRow(task).querySelector('.due-date')
    ).toBeNull();
  });

  it.each([
    'To Do',
    'In Progress'
  ])(
    'marks an unfinished past-due task as overdue: %s',
    status => {
      const task = {
        ...todoTask,
        status,
        dueDate: '2026-12-25'
      };

      renderTaskList({
        tasks: [task]
      });

      const dueDate = getTaskRow(
        task
      ).querySelector('.due-date');

      expect(
        dueDate.classList.contains('overdue')
      ).toBe(true);

      expect(
        dueDate.textContent
      ).toContain('Overdue');
    }
  );

  it('does not mark a completed task as overdue', () => {
    renderTaskList();

    const dueDate = getTaskRow(
      completedTask
    ).querySelector('.due-date');

    expect(
      dueDate.classList.contains('overdue')
    ).toBe(false);

    expect(
      dueDate.textContent
    ).not.toContain('Overdue');
  });

  it.each([
    TODAY,
    '2026-12-27'
  ])(
    'does not mark a current or future due date as overdue: %s',
    dueDate => {
      const task = {
        ...todoTask,
        dueDate
      };

      renderTaskList({
        tasks: [task]
      });

      const element = getTaskRow(
        task
      ).querySelector('.due-date');

      expect(
        element.classList.contains('overdue')
      ).toBe(false);
    }
  );

  it('renders task-specific edit and delete controls', () => {
    renderTaskList();

    for (const task of tasks) {
      const row = within(getTaskRow(task));

      expect(
        row.getByRole('button', {
          name: `Edit task ${task.title}`
        })
      ).toBeTruthy();

      expect(
        row.getByRole('button', {
          name: `Delete task ${task.title}`
        })
      ).toBeTruthy();
    }
  });

  it('does not execute mutation callbacks during rendering', () => {
    const { props } = renderTaskList();

    expect(
      props.onEditTask
    ).not.toHaveBeenCalled();

    expect(
      props.onDeleteTask
    ).not.toHaveBeenCalled();

    expect(
      props.onStatusChange
    ).not.toHaveBeenCalled();
  });
});

describe('TaskList - interactions and mutation protection', () => {
  function getEditButton(task) {
    return within(getTaskRow(task)).getByRole(
      'button',
      { name: `Edit task ${task.title}` }
    );
  }

  function getDeleteButton(task) {
    return within(getTaskRow(task)).getByRole(
      'button',
      { name: `Delete task ${task.title}` }
    );
  }

  it.each(tasks)(
    'passes the correct task record to the edit callback: $id',
    task => {
      const { props } = renderTaskList();

      fireEvent.click(getEditButton(task));

      expect(props.onEditTask).toHaveBeenCalledTimes(1);
      expect(props.onEditTask).toHaveBeenCalledWith(task);

      expect(props.onDeleteTask).not.toHaveBeenCalled();
      expect(props.onStatusChange).not.toHaveBeenCalled();
    }
  );

  it.each(tasks)(
    'passes the correct task record to the delete callback: $id',
    task => {
      const { props } = renderTaskList();

      fireEvent.click(getDeleteButton(task));

      expect(props.onDeleteTask).toHaveBeenCalledTimes(1);
      expect(props.onDeleteTask).toHaveBeenCalledWith(task);

      expect(props.onEditTask).not.toHaveBeenCalled();
      expect(props.onStatusChange).not.toHaveBeenCalled();
    }
  );

  it.each([
    [todoTask, 'Completed'],
    [inProgressTask, 'Completed'],
    [completedTask, 'To Do']
  ])(
    'requests the correct quick completion transition: %s',
    (task, expectedStatus) => {
      const { props } = renderTaskList();

      fireEvent.click(getCompletionButton(task));

      expect(
        props.onStatusChange
      ).toHaveBeenCalledTimes(1);

      expect(
        props.onStatusChange
      ).toHaveBeenCalledWith(
        task.id,
        expectedStatus
      );
    }
  );

  it.each([
    [todoTask, 'In Progress'],
    [todoTask, 'Completed'],
    [inProgressTask, 'To Do'],
    [inProgressTask, 'Completed'],
    [completedTask, 'To Do'],
    [completedTask, 'In Progress']
  ])(
    'requests a valid dropdown status transition: %s to %s',
    (task, nextStatus) => {
      const { props } = renderTaskList();

      fireEvent.change(getStatusSelect(task), {
        target: { value: nextStatus }
      });

      expect(
        props.onStatusChange
      ).toHaveBeenCalledTimes(1);

      expect(
        props.onStatusChange
      ).toHaveBeenCalledWith(
        task.id,
        nextStatus
      );
    }
  );

  it.each(tasks)(
    'does not request an unchanged status: $id',
    task => {
      const { props } = renderTaskList();

      fireEvent.change(getStatusSelect(task), {
        target: { value: task.status }
      });

      expect(
        props.onStatusChange
      ).not.toHaveBeenCalled();
    }
  );

  it('does not request an unsupported status', () => {
    const { props } = renderTaskList();

    fireEvent.change(getStatusSelect(todoTask), {
      target: { value: 'Archived' }
    });

    expect(
      props.onStatusChange
    ).not.toHaveBeenCalled();
  });

  it('retains the parent-provided status after a change request', () => {
    const { props } = renderTaskList();

    fireEvent.change(getStatusSelect(todoTask), {
      target: { value: 'In Progress' }
    });

    expect(
      props.onStatusChange
    ).toHaveBeenCalledWith(
      todoTask.id,
      'In Progress'
    );

    expect(
      getStatusSelect(todoTask).value
    ).toBe('To Do');

    expect(todoTask.status).toBe('To Do');
  });

  it('does not optimistically mark a task as completed', () => {
    const { props } = renderTaskList();

    fireEvent.click(getCompletionButton(todoTask));

    expect(
      props.onStatusChange
    ).toHaveBeenCalledWith(
      todoTask.id,
      'Completed'
    );

    expect(
      getCompletionButton(todoTask)
        .getAttribute('aria-pressed')
    ).toBe('false');

    expect(
      getTaskRow(todoTask)
        .classList.contains('is-complete')
    ).toBe(false);
  });

  it('displays a confirmed status after receiving updated props', () => {
    const { props, rerender } = renderTaskList();

    const updatedTask = {
      ...todoTask,
      status: 'Completed'
    };

    rerender(
      <TaskList
        {...props}
        tasks={[
          updatedTask,
          inProgressTask,
          completedTask
        ]}
      />
    );

    expect(
      getStatusSelect(updatedTask).value
    ).toBe('Completed');

    expect(
      getCompletionButton(updatedTask)
        .getAttribute('aria-pressed')
    ).toBe('true');

    expect(
      getTaskRow(updatedTask)
        .classList.contains('is-complete')
    ).toBe(true);

    expect(
      props.onStatusChange
    ).not.toHaveBeenCalled();
  });

  it.each([
    'loading',
    'mutating',
    'disabled'
  ])(
    'disables all task actions when %s is true',
    property => {
      renderTaskList({
        [property]: true
      });

      for (const task of tasks) {
        expect(
          getCompletionButton(task).disabled
        ).toBe(true);

        expect(
          getStatusSelect(task).disabled
        ).toBe(true);

        expect(
          getEditButton(task).disabled
        ).toBe(true);

        expect(
          getDeleteButton(task).disabled
        ).toBe(true);
      }
    }
  );

  it.each([
    'loading',
    'mutating',
    'disabled'
  ])(
    'blocks mutation callbacks when %s is true',
    property => {
      const { props } = renderTaskList({
        [property]: true
      });

      fireEvent.click(
        getCompletionButton(todoTask)
      );

      fireEvent.change(
        getStatusSelect(todoTask),
        {
          target: { value: 'In Progress' }
        }
      );

      fireEvent.click(getEditButton(todoTask));
      fireEvent.click(getDeleteButton(todoTask));

      expect(
        props.onStatusChange
      ).not.toHaveBeenCalled();

      expect(
        props.onEditTask
      ).not.toHaveBeenCalled();

      expect(
        props.onDeleteTask
      ).not.toHaveBeenCalled();
    }
  );

  it.each([
    [{ loading: true }, 'true'],
    [{ mutating: true }, 'true'],
    [{ disabled: true }, 'false'],
    [{}, 'false']
  ])(
    'exposes the appropriate list busy state: %j',
    (overrides, expected) => {
      renderTaskList(overrides);

      expect(
        screen.getByRole('list', {
          name: 'Tasks'
        }).getAttribute('aria-busy')
      ).toBe(expected);
    }
  );

  it('reenables task actions when a mutation finishes', () => {
    const { props, rerender } = renderTaskList({
      mutating: true
    });

    expect(
      getStatusSelect(todoTask).disabled
    ).toBe(true);

    rerender(
      <TaskList
        {...props}
        mutating={false}
      />
    );

    expect(
      getStatusSelect(todoTask).disabled
    ).toBe(false);

    expect(
      getCompletionButton(todoTask).disabled
    ).toBe(false);

    expect(
      getEditButton(todoTask).disabled
    ).toBe(false);

    expect(
      getDeleteButton(todoTask).disabled
    ).toBe(false);

    fireEvent.click(getCompletionButton(todoTask));

    expect(
      props.onStatusChange
    ).toHaveBeenCalledWith(
      todoTask.id,
      'Completed'
    );
  });

  it('disables status controls when no status callback is provided', () => {
    renderTaskList({
      onStatusChange: undefined
    });

    expect(
      getStatusSelect(todoTask).disabled
    ).toBe(true);

    expect(
      getCompletionButton(todoTask).disabled
    ).toBe(true);

    expect(
      getEditButton(todoTask).disabled
    ).toBe(false);

    expect(
      getDeleteButton(todoTask).disabled
    ).toBe(false);
  });

  it('disables editing when no edit callback is provided', () => {
    renderTaskList({
      onEditTask: undefined
    });

    expect(
      getEditButton(todoTask).disabled
    ).toBe(true);

    expect(
      getDeleteButton(todoTask).disabled
    ).toBe(false);

    expect(
      getStatusSelect(todoTask).disabled
    ).toBe(false);
  });

  it('disables deletion when no delete callback is provided', () => {
    renderTaskList({
      onDeleteTask: undefined
    });

    expect(
      getDeleteButton(todoTask).disabled
    ).toBe(true);

    expect(
      getEditButton(todoTask).disabled
    ).toBe(false);

    expect(
      getStatusSelect(todoTask).disabled
    ).toBe(false);
  });

  it('supports read-only rendering without mutation callbacks', () => {
    renderTaskList({
      onEditTask: undefined,
      onDeleteTask: undefined,
      onStatusChange: undefined
    });

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(3);

    for (const task of tasks) {
      expect(
        getCompletionButton(task).disabled
      ).toBe(true);

      expect(
        getStatusSelect(task).disabled
      ).toBe(true);

      expect(
        getEditButton(task).disabled
      ).toBe(true);

      expect(
        getDeleteButton(task).disabled
      ).toBe(true);
    }
  });

  it('does not remove a task before the parent confirms deletion', () => {
    const { props } = renderTaskList();

    fireEvent.click(getDeleteButton(todoTask));

    expect(
      props.onDeleteTask
    ).toHaveBeenCalledWith(todoTask);

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(3);

    expect(getTaskRow(todoTask)).toBeTruthy();
  });

  it('reflects a confirmed deletion through updated props', () => {
    const { props, rerender } = renderTaskList();

    rerender(
      <TaskList
        {...props}
        tasks={[
          inProgressTask,
          completedTask
        ]}
      />
    );

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(2);

    expect(
      screen.queryByRole('listitem', {
        name: todoTask.title
      })
    ).toBeNull();

    expect(
      props.onDeleteTask
    ).not.toHaveBeenCalled();
  });
});
