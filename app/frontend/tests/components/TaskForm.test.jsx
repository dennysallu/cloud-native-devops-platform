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
  within,
  waitFor
} from '@testing-library/react';

import {
  TaskForm
} from '../../src/components/TaskForm.jsx';

// Representative backend project records.
const personalProject = {
  id: 11,
  name: 'Personal',
  description: 'Personal tasks'
};

const engineeringProject = {
  id: 12,
  name: 'Engineering',
  description: 'Engineering tasks'
};

const projects = [
  personalProject,
  engineeringProject
];

// Representative backend task record.
const existingTask = {
  id: 9,
  projectId: 12,
  projectName: 'Engineering',
  title: 'Configure monitoring',
  description: 'Deploy Prometheus',
  priority: 'High',
  status: 'In Progress',
  dueDate: '2027-01-15',
  createdAt: '2026-12-26T13:42:58.915Z',
  updatedAt: '2026-12-26T13:42:58.915Z'
};

// Render the component with reusable default properties.
function renderTaskForm(overrides = {}) {
  const props = {
    task: null,
    projects,
    selectedProjectId: null,
    onSubmit: vi.fn().mockResolvedValue(existingTask),
    onClose: vi.fn(),
    submitting: false,
    error: null,
    onClearError: vi.fn(),
    ...overrides
  };

  const view = render(
    <TaskForm {...props} />
  );

  return {
    ...view,
    props
  };
}

function getTitleInput() {
  return screen.getByRole('textbox', {
    name: /task title/i
  });
}

function getDescriptionInput() {
  return screen.getByRole('textbox', {
    name: /description/i
  });
}

function getProjectSelect() {
  return screen.getByRole('combobox', {
    name: /project/i
  });
}

function getPrioritySelect() {
  return screen.getByRole('combobox', {
    name: /priority/i
  });
}

function getStatusSelect() {
  return screen.getByRole('combobox', {
    name: /status/i
  });
}

function getDueDateInput() {
  return screen.getByLabelText(/due date/i);
}

describe('TaskForm - rendering and initial values', () => {
  it('renders the task creation dialog and all editable fields', () => {
    renderTaskForm();

    const dialog = screen.getByRole('dialog', {
      name: 'Create a task'
    });

    expect(
      dialog.getAttribute('aria-modal')
    ).toBe('true');

    expect(getTitleInput()).toBeTruthy();
    expect(getDescriptionInput()).toBeTruthy();
    expect(getProjectSelect()).toBeTruthy();
    expect(getPrioritySelect()).toBeTruthy();
    expect(getStatusSelect()).toBeTruthy();
    expect(getDueDateInput()).toBeTruthy();

    expect(
      within(dialog).getByRole('button', {
        name: 'Create task'
      })
    ).toBeTruthy();

    expect(
      within(dialog).getByRole('button', {
        name: 'Cancel'
      })
    ).toBeTruthy();
  });

  it('initializes the default task creation values', () => {
    renderTaskForm();

    expect(getTitleInput().value).toBe('');
    expect(getDescriptionInput().value).toBe('');
    expect(getProjectSelect().value).toBe('11');
    expect(getPrioritySelect().value).toBe('Medium');
    expect(getStatusSelect().value).toBe('To Do');
    expect(getDueDateInput().value).toBe('');
  });

  it('prefers the currently selected project', () => {
    renderTaskForm({
      selectedProjectId: 12
    });

    expect(
      getProjectSelect().value
    ).toBe('12');
  });

  it('prefers Personal when no project is selected', () => {
    renderTaskForm({
      projects: [
        engineeringProject,
        personalProject
      ]
    });

    expect(
      getProjectSelect().value
    ).toBe('11');
  });

  it('falls back to the first available project', () => {
    renderTaskForm({
      projects: [engineeringProject]
    });

    expect(
      getProjectSelect().value
    ).toBe('12');
  });

  it('ignores an unavailable selected project', () => {
    renderTaskForm({
      selectedProjectId: 999
    });

    expect(
      getProjectSelect().value
    ).toBe('11');
  });

  it('renders project options from backend records', () => {
    renderTaskForm();

    const options = within(
      getProjectSelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.value)
    ).toEqual(['', '11', '12']);

    expect(
      options.map(option => option.textContent.trim())
    ).toEqual([
      'Select a project',
      'Personal',
      'Engineering'
    ]);
  });

  it('renders all supported task priorities', () => {
    renderTaskForm();

    const options = within(
      getPrioritySelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.value)
    ).toEqual([
      'Low',
      'Medium',
      'High'
    ]);
  });

  it('renders all supported task statuses', () => {
    renderTaskForm();

    const options = within(
      getStatusSelect()
    ).getAllByRole('option');

    expect(
      options.map(option => option.value)
    ).toEqual([
      'To Do',
      'In Progress',
      'Completed'
    ]);
  });

  it('prepopulates all editable fields in editing mode', () => {
    renderTaskForm({
      task: existingTask,
      selectedProjectId: 11
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Edit task'
      })
    ).toBeTruthy();

    expect(getTitleInput().value).toBe(
      existingTask.title
    );

    expect(getDescriptionInput().value).toBe(
      existingTask.description
    );

    expect(getProjectSelect().value).toBe('12');
    expect(getPrioritySelect().value).toBe('High');

    expect(
      getStatusSelect().value
    ).toBe('In Progress');

    expect(
      getDueDateInput().value
    ).toBe('2027-01-15');

    expect(
      screen.getByRole('button', {
        name: 'Save changes'
      })
    ).toBeTruthy();
  });

  it('renders a null due date as an empty date field', () => {
    renderTaskForm({
      task: {
        ...existingTask,
        dueDate: null
      }
    });

    expect(
      getDueDateInput().value
    ).toBe('');
  });

  it('prevents task creation when no projects exist', () => {
    const { props } = renderTaskForm({
      projects: []
    });

    expect(
      screen.getByRole('status').textContent
    ).toContain(
      'Create a project before adding a task.'
    );

    expect(
      getProjectSelect().disabled
    ).toBe(true);

    const submitButton = screen.getByRole(
      'button',
      { name: 'Create task' }
    );

    expect(submitButton.disabled).toBe(true);

    fireEvent.click(submitButton);

    expect(
      props.onSubmit
    ).not.toHaveBeenCalled();
  });

  it('updates character counters as the user enters text', () => {
    renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: {
        value: 'Configure monitoring'
      }
    });

    fireEvent.change(getDescriptionInput(), {
      target: {
        value: 'Deploy Prometheus'
      }
    });

    expect(
      screen.getByText('20 / 120')
    ).toBeTruthy();

    expect(
      screen.getByText('17 / 500')
    ).toBeTruthy();
  });
});

describe('TaskForm - input validation', () => {
  function submitForm() {
    const form = screen
      .getByRole('dialog')
      .querySelector('form');

    fireEvent.submit(form);
  }

  it('rejects an empty task title', () => {
    const { props } = renderTaskForm();

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Task title is required.');

    expect(props.onSubmit).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();

    expect(document.activeElement).toBe(
      getTitleInput()
    );
  });

  it('rejects a whitespace-only task title', () => {
    const { props } = renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: { value: '   ' }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Task title is required.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a task title exceeding 120 characters', () => {
    const { props } = renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: { value: 'A'.repeat(121) }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain(
      'Task title must not exceed 120 characters.'
    );

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a description exceeding 500 characters', () => {
    const { props } = renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: { value: 'Valid task' }
    });

    fireEvent.change(getDescriptionInput(), {
      target: { value: 'A'.repeat(501) }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain(
      'Description must not exceed 500 characters.'
    );

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('accepts the maximum supported field lengths', async () => {
    const { props } = renderTaskForm();

    const title = 'A'.repeat(120);
    const description = 'B'.repeat(500);

    fireEvent.change(getTitleInput(), {
      target: { value: title }
    });

    fireEvent.change(getDescriptionInput(), {
      target: { value: description }
    });

    submitForm();

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith({
        title,
        description,
        projectId: 11,
        priority: 'Medium',
        status: 'To Do',
        dueDate: null
      });

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('rejects a missing project selection', () => {
    const { props } = renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: { value: 'Valid task' }
    });

    fireEvent.change(getProjectSelect(), {
      target: { value: '' }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please select a valid project.');

    expect(props.onSubmit).not.toHaveBeenCalled();

    expect(document.activeElement).toBe(
      getProjectSelect()
    );
  });

  it('rejects a project that is no longer available', () => {
    const { props } = renderTaskForm({
      task: existingTask,
      projects: [personalProject]
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please select a valid project.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects submission when no projects exist', () => {
    const { props } = renderTaskForm({
      projects: []
    });

    fireEvent.change(getTitleInput(), {
      target: { value: 'Valid task' }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please select a valid project.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an unsupported priority', () => {
    const { props } = renderTaskForm({
      task: {
        ...existingTask,
        priority: 'Critical'
      }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please select a valid priority.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects an unsupported task status', () => {
    const { props } = renderTaskForm({
      task: {
        ...existingTask,
        status: 'Archived'
      }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please select a valid status.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    '2027-02-29',
    '2027-04-31',
    '2027-13-01',
    '2027-01-00',
    '0000-01-01',
    '10000-01-01',
    '15/01/2027'
  ])('rejects an invalid calendar date: %s', dueDate => {
    const { props } = renderTaskForm({
      task: {
        ...existingTask,
        dueDate
      }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please enter a valid due date.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    '2028-02-29',
    '2000-02-29',
    '2027-01-15',
    '2020-01-01',
    '0001-01-01',
    '9999-12-31'
  ])('accepts a valid calendar date: %s', async dueDate => {
    const { props } = renderTaskForm();

    fireEvent.change(getTitleInput(), {
      target: { value: 'Valid task' }
    });

    fireEvent.change(getDueDateInput(), {
      target: { value: dueDate }
    });

    submitForm();

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          dueDate
        })
      );

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('rejects a non-leap-century calendar date', () => {
    const { props } = renderTaskForm({
      task: {
        ...existingTask,
        dueDate: '1900-02-29'
      }
    });

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Please enter a valid due date.');

    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('clears validation errors when the user corrects input', () => {
    const { props } = renderTaskForm();

    submitForm();

    expect(
      screen.getByRole('alert')
    ).toBeTruthy();

    fireEvent.change(getTitleInput(), {
      target: { value: 'Corrected task title' }
    });

    expect(
      screen.queryByRole('alert')
    ).toBeNull();

    expect(props.onClearError).toHaveBeenCalled();
  });
});

describe('TaskForm - submission and error handling', () => {
  function submitForm() {
    fireEvent.submit(
      screen.getByRole('dialog').querySelector('form')
    );
  }

  function enterValidTitle(value = 'Configure monitoring') {
    fireEvent.change(getTitleInput(), {
      target: { value }
    });
  }

  function deferredSubmission() {
    let resolve;
    let reject;

    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });

    return { promise, resolve, reject };
  }

  it('submits a complete backend-compatible creation payload', async () => {
    const { props } = renderTaskForm();

    enterValidTitle('  Configure Kubernetes monitoring  ');

    fireEvent.change(getDescriptionInput(), {
      target: {
        value: '  Deploy Prometheus and Grafana  '
      }
    });

    fireEvent.change(getProjectSelect(), {
      target: { value: '12' }
    });

    fireEvent.change(getPrioritySelect(), {
      target: { value: 'High' }
    });

    fireEvent.change(getStatusSelect(), {
      target: { value: 'In Progress' }
    });

    fireEvent.change(getDueDateInput(), {
      target: { value: '2027-01-15' }
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create task'
      })
    );

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledTimes(1);

      expect(props.onSubmit).toHaveBeenCalledWith({
        title: 'Configure Kubernetes monitoring',
        description: 'Deploy Prometheus and Grafana',
        projectId: 12,
        priority: 'High',
        status: 'In Progress',
        dueDate: '2027-01-15'
      });

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('submits default values for optional task fields', async () => {
    const { props } = renderTaskForm();

    enterValidTitle('Review deployment');

    submitForm();

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith({
        title: 'Review deployment',
        description: '',
        projectId: 11,
        priority: 'Medium',
        status: 'To Do',
        dueDate: null
      });

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('submits updated values when editing a task', async () => {
    const { props } = renderTaskForm({
      task: existingTask
    });

    enterValidTitle('Monitoring configuration completed');

    fireEvent.change(getDescriptionInput(), {
      target: { value: 'Prometheus is operational' }
    });

    fireEvent.change(getProjectSelect(), {
      target: { value: '11' }
    });

    fireEvent.change(getPrioritySelect(), {
      target: { value: 'Low' }
    });

    fireEvent.change(getStatusSelect(), {
      target: { value: 'Completed' }
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Save changes'
      })
    );

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith({
        title: 'Monitoring configuration completed',
        description: 'Prometheus is operational',
        projectId: 11,
        priority: 'Low',
        status: 'Completed',
        dueDate: '2027-01-15'
      });

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('submits null when an existing due date is cleared', async () => {
    const { props } = renderTaskForm({
      task: existingTask
    });

    fireEvent.change(getDueDateInput(), {
      target: { value: '' }
    });

    submitForm();

    await waitFor(() => {
      expect(props.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          dueDate: null
        })
      );

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('waits for server confirmation before closing', async () => {
    const pending = deferredSubmission();

    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockReturnValue(pending.promise)
    });

    enterValidTitle();

    submitForm();

    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Saving...'
      }).disabled
    ).toBe(true);

    expect(
      screen.getByRole('dialog').getAttribute('aria-busy')
    ).toBe('true');

    pending.resolve(existingTask);

    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('prevents duplicate submissions while saving', async () => {
    const pending = deferredSubmission();

    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockReturnValue(pending.promise)
    });

    enterValidTitle();

    submitForm();
    submitForm();
    submitForm();

    expect(props.onSubmit).toHaveBeenCalledTimes(1);
    expect(props.onClose).not.toHaveBeenCalled();

    pending.resolve(existingTask);

    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('preserves all entered values when submission fails', async () => {
    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockRejectedValue(
        new Error('Unable to save task')
      )
    });

    enterValidTitle('Configure monitoring');

    fireEvent.change(getDescriptionInput(), {
      target: { value: 'Deploy Prometheus' }
    });

    fireEvent.change(getProjectSelect(), {
      target: { value: '12' }
    });

    fireEvent.change(getPrioritySelect(), {
      target: { value: 'High' }
    });

    fireEvent.change(getStatusSelect(), {
      target: { value: 'In Progress' }
    });

    fireEvent.change(getDueDateInput(), {
      target: { value: '2027-01-15' }
    });

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Unable to save task');
    });

    expect(getTitleInput().value).toBe(
      'Configure monitoring'
    );

    expect(getDescriptionInput().value).toBe(
      'Deploy Prometheus'
    );

    expect(getProjectSelect().value).toBe('12');
    expect(getPrioritySelect().value).toBe('High');
    expect(getStatusSelect().value).toBe('In Progress');
    expect(getDueDateInput().value).toBe('2027-01-15');

    expect(props.onClose).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Create task'
      }).disabled
    ).toBe(false);
  });

  it('displays a backend project-not-found error', async () => {
    const backendError = Object.assign(
      new Error('Project not found'),
      {
        status: 404,
        code: 'PROJECT_NOT_FOUND',
        requestId: 'task-form-test'
      }
    );

    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockRejectedValue(backendError)
    });

    enterValidTitle();

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Project not found');
    });

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('displays a backend task-not-found error during editing', async () => {
    const backendError = Object.assign(
      new Error('Task not found'),
      {
        status: 404,
        code: 'TASK_NOT_FOUND'
      }
    );

    const { props } = renderTaskForm({
      task: existingTask,
      onSubmit: vi.fn().mockRejectedValue(backendError)
    });

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Task not found');
    });

    expect(props.onClose).not.toHaveBeenCalled();

    expect(getTitleInput().value).toBe(
      existingTask.title
    );
  });

  it('displays a network error without closing the form', async () => {
    const networkError = Object.assign(
      new Error('Unable to connect to the server'),
      {
        status: 0,
        code: 'NETWORK_ERROR'
      }
    );

    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockRejectedValue(networkError)
    });

    enterValidTitle();

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Unable to connect to the server');
    });

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('uses a fallback message when an error has no message', async () => {
    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockRejectedValue({})
    });

    enterValidTitle();

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain(
        'Unable to save the task. Please try again.'
      );
    });

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it.each([
    undefined,
    null,
    {},
    { id: 0 },
    { id: -1 },
    { id: '9' }
  ])('does not close after an unconfirmed response: %j', async result => {
    const { props } = renderTaskForm({
      onSubmit: vi.fn().mockResolvedValue(result)
    });

    enterValidTitle();

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('The task save was not confirmed.');
    });

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('allows a successful submission after a previous failure', async () => {
    const onSubmit = vi.fn()
      .mockRejectedValueOnce(
        new Error('Temporary validation failure')
      )
      .mockResolvedValueOnce(existingTask);

    const { props } = renderTaskForm({
      onSubmit
    });

    enterValidTitle();

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Temporary validation failure');
    });

    expect(props.onClose).not.toHaveBeenCalled();

    enterValidTitle('Corrected monitoring task');

    expect(screen.queryByRole('alert')).toBeNull();

    submitForm();

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(2);

      expect(onSubmit).toHaveBeenLastCalledWith(
        expect.objectContaining({
          title: 'Corrected monitoring task'
        })
      );

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('displays an error supplied by the parent component', () => {
    renderTaskForm({
      error: new Error('Backend validation failed')
    });

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Backend validation failed');
  });

  it('blocks submission when the parent reports an active save', () => {
    const { props } = renderTaskForm({
      task: existingTask,
      submitting: true
    });

    submitForm();

    expect(props.onSubmit).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Saving...'
      }).disabled
    ).toBe(true);
  });
});

describe('TaskForm - accessibility and dialog behavior', () => {
  function getDialog() {
    return screen.getByRole('dialog');
  }

  function getCloseButton() {
    return screen.getByRole('button', {
      name: 'Close task dialog'
    });
  }

  function getCancelButton() {
    return screen.getByRole('button', {
      name: 'Cancel'
    });
  }

  it('focuses the task title when the dialog opens', () => {
    renderTaskForm();

    expect(document.activeElement).toBe(
      getTitleInput()
    );
  });

  it('restores the previous focus when the dialog unmounts', () => {
    const trigger = document.createElement('button');

    trigger.textContent = 'Open task form';
    document.body.appendChild(trigger);

    try {
      trigger.focus();

      const { unmount } = renderTaskForm();

      expect(document.activeElement).toBe(
        getTitleInput()
      );

      unmount();

      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });

  it('closes the dialog when Cancel is clicked', () => {
    const { props } = renderTaskForm();

    fireEvent.click(getCancelButton());

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('closes the dialog when the close button is clicked', () => {
    const { props } = renderTaskForm();

    fireEvent.click(getCloseButton());

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('closes the dialog when Escape is pressed', () => {
    const { props } = renderTaskForm();

    fireEvent.keyDown(getTitleInput(), {
      key: 'Escape'
    });

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('closes the dialog when the backdrop is clicked', () => {
    const { props } = renderTaskForm();

    const backdrop = getDialog().parentElement;

    fireEvent.mouseDown(backdrop);

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('does not close when interacting inside the dialog', () => {
    const { props } = renderTaskForm();

    fireEvent.mouseDown(getDialog());
    fireEvent.mouseDown(getTitleInput());
    fireEvent.mouseDown(getProjectSelect());

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('wraps forward keyboard focus from the last to the first control', () => {
    renderTaskForm();

    const submitButton = screen.getByRole('button', {
      name: 'Create task'
    });

    submitButton.focus();

    fireEvent.keyDown(submitButton, {
      key: 'Tab'
    });

    expect(document.activeElement).toBe(
      getCloseButton()
    );
  });

  it('wraps backward keyboard focus from the first to the last control', () => {
    renderTaskForm();

    const closeButton = getCloseButton();

    closeButton.focus();

    fireEvent.keyDown(closeButton, {
      key: 'Tab',
      shiftKey: true
    });

    expect(document.activeElement).toBe(
      screen.getByRole('button', {
        name: 'Create task'
      })
    );
  });

  it('redirects focus from the dialog container to the first control', () => {
    renderTaskForm();

    const dialog = getDialog();

    dialog.focus();

    fireEvent.keyDown(dialog, {
      key: 'Tab'
    });

    expect(document.activeElement).toBe(
      getCloseButton()
    );
  });

  it('disables all editable fields and action buttons while saving', () => {
    renderTaskForm({
      submitting: true
    });

    const controls = [
      getTitleInput(),
      getDescriptionInput(),
      getProjectSelect(),
      getPrioritySelect(),
      getStatusSelect(),
      getDueDateInput(),
      getCloseButton(),
      getCancelButton(),
      screen.getByRole('button', {
        name: 'Saving...'
      })
    ];

    for (const control of controls) {
      expect(control.disabled).toBe(true);
    }

    expect(
      getDialog().getAttribute('aria-busy')
    ).toBe('true');
  });

  it('prevents dialog closure while the parent reports an active save', () => {
    const { props } = renderTaskForm({
      submitting: true
    });

    fireEvent.click(getCloseButton());
    fireEvent.click(getCancelButton());

    fireEvent.keyDown(getDialog(), {
      key: 'Escape'
    });

    fireEvent.mouseDown(
      getDialog().parentElement
    );

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('keeps focus inside the dialog when all controls are disabled', () => {
    renderTaskForm({
      submitting: true
    });

    const dialog = getDialog();

    fireEvent.keyDown(dialog, {
      key: 'Tab'
    });

    expect(document.activeElement).toBe(dialog);
  });

  it('prevents closure during a pending local submission', async () => {
    let resolveSubmission;

    const pendingSubmission = new Promise(resolve => {
      resolveSubmission = resolve;
    });

    const { props } = renderTaskForm({
      task: existingTask,
      onSubmit: vi.fn().mockReturnValue(
        pendingSubmission
      )
    });

    fireEvent.submit(
      getDialog().querySelector('form')
    );

    expect(props.onSubmit).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(getDialog(), {
      key: 'Escape'
    });

    fireEvent.mouseDown(
      getDialog().parentElement
    );

    fireEvent.click(getCancelButton());
    fireEvent.click(getCloseButton());

    expect(props.onClose).not.toHaveBeenCalled();

    resolveSubmission(existingTask);

    await waitFor(() => {
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('associates validation errors with the task title input', () => {
    renderTaskForm();

    fireEvent.submit(
      getDialog().querySelector('form')
    );

    const alert = screen.getByRole('alert');

    expect(alert.id).toBeTruthy();

    expect(
      getTitleInput().getAttribute('aria-describedby')
    ).toBe(alert.id);
  });

  it('marks required fields with native required attributes', () => {
    renderTaskForm();

    expect(getTitleInput().required).toBe(true);
    expect(getProjectSelect().required).toBe(true);

    expect(getDescriptionInput().required).toBe(false);
    expect(getDueDateInput().required).toBe(false);
  });
});
