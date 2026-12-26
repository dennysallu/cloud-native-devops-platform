import {
  describe,
  expect,
  it,
  vi
} from 'vitest';

import {
  act,
  render,
  screen,
  fireEvent,
  waitFor
} from '@testing-library/react';

import {
  TaskDeleteDialog
} from '../../src/components/TaskDeleteDialog.jsx';

const task = {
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

function renderDialog(overrides = {}) {
  const props = {
    task,
    onConfirm: vi.fn().mockResolvedValue(null),
    onClose: vi.fn(),
    submitting: false,
    error: null,
    ...overrides
  };

  const view = render(
    <TaskDeleteDialog {...props} />
  );

  return {
    ...view,
    props
  };
}

function getDialog() {
  return screen.getByRole('alertdialog', {
    name: 'Delete task?'
  });
}

function getConfirmButton() {
  return screen.getByRole('button', {
    name: 'Delete task',
    exact: true
  });
}

function getCancelButton() {
  return screen.getByRole('button', {
    name: 'Cancel',
    exact: true
  });
}

function getCloseButton() {
  return screen.getByRole('button', {
    name: 'Close dialog'
  });
}

function createDeferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe('TaskDeleteDialog - rendering', () => {
  it('renders an accessible confirmation dialog', () => {
    renderDialog();

    expect(getDialog()).toBeTruthy();

    expect(
      getDialog().getAttribute('aria-modal')
    ).toBe('true');
  });

  it('displays the selected task title', () => {
    renderDialog();

    expect(
      screen.getByText(task.title)
    ).toBeTruthy();
  });

  it('displays the permanent deletion warning', () => {
    renderDialog();

    expect(
      screen.getByText(/This action cannot be undone/)
    ).toBeTruthy();
  });

  it('displays the associated project name', () => {
    renderDialog();

    expect(
      screen.getByText('Project: Personal')
    ).toBeTruthy();
  });

  it('omits unavailable project metadata', () => {
    renderDialog({
      task: {
        ...task,
        projectName: null
      }
    });

    expect(
      screen.queryByText(/^Project:/)
    ).toBeNull();
  });

  it.each([
    'To Do',
    'In Progress',
    'Completed'
  ])('displays the task status: %s', status => {
    renderDialog({
      task: {
        ...task,
        status
      }
    });

    expect(
      screen.getByText(`Status: ${status}`)
    ).toBeTruthy();
  });

  it('renders confirmation and dismissal controls', () => {
    renderDialog();

    expect(getConfirmButton().disabled).toBe(false);
    expect(getCancelButton().disabled).toBe(false);
    expect(getCloseButton().disabled).toBe(false);
  });

  it('does not request deletion during rendering', () => {
    const { props } = renderDialog();

    expect(props.onConfirm).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('displays an externally supplied error', () => {
    renderDialog({
      error: new Error('Task deletion failed')
    });

    expect(
      screen.getByRole('alert').textContent
    ).toBe('Task deletion failed');
  });
});

describe('TaskDeleteDialog - confirmation and errors', () => {
  it('requests deletion using the selected task ID', async () => {
    const { props } = renderDialog();

    fireEvent.click(getConfirmButton());

    await waitFor(() => {
      expect(props.onConfirm).toHaveBeenCalledTimes(1);

      expect(
        props.onConfirm
      ).toHaveBeenCalledWith(task.id);

      expect(props.onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('does not close before deletion is confirmed', async () => {
    const request = createDeferred();

    const { props } = renderDialog({
      onConfirm: vi.fn(() => request.promise)
    });

    fireEvent.click(getConfirmButton());

    expect(props.onClose).not.toHaveBeenCalled();

    await act(async () => {
      request.resolve(null);
    });

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    undefined,
    false,
    {},
    { success: true }
  ])(
    'retains the dialog for an unconfirmed result: %j',
    async result => {
      const { props } = renderDialog({
        onConfirm: vi.fn().mockResolvedValue(result)
      });

      fireEvent.click(getConfirmButton());

      const alert = await screen.findByRole('alert');

      expect(alert.textContent).toContain(
        'Deletion was not confirmed.'
      );

      expect(props.onClose).not.toHaveBeenCalled();
      expect(getConfirmButton().disabled).toBe(false);
    }
  );

  it('displays a rejected deletion request error', async () => {
    const { props } = renderDialog({
      onConfirm: vi.fn().mockRejectedValue(
        new Error('Task not found')
      )
    });

    fireEvent.click(getConfirmButton());

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe('Task not found');
    expect(props.onClose).not.toHaveBeenCalled();
    expect(getConfirmButton().disabled).toBe(false);
  });

  it('provides a fallback error when no message exists', async () => {
    const { props } = renderDialog({
      onConfirm: vi.fn().mockRejectedValue(null)
    });

    fireEvent.click(getConfirmButton());

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Unable to confirm task deletion.'
    );

    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('handles a synchronous confirmation error', async () => {
    const { props } = renderDialog({
      onConfirm: vi.fn(() => {
        throw new Error('Unexpected failure');
      })
    });

    fireEvent.click(getConfirmButton());

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toBe('Unexpected failure');
    expect(props.onClose).not.toHaveBeenCalled();
  });

  it('allows another confirmation after a failed request', async () => {
    const onConfirm = vi.fn()
      .mockRejectedValueOnce(
        new Error('Temporary failure')
      )
      .mockResolvedValueOnce(null);

    const { props } = renderDialog({
      onConfirm
    });

    fireEvent.click(getConfirmButton());

    await screen.findByRole('alert');

    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.click(getConfirmButton());

    await waitFor(() => {
      expect(onConfirm).toHaveBeenCalledTimes(2);
      expect(props.onClose).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.queryByRole('alert')
    ).toBeNull();
  });
});

describe('TaskDeleteDialog - dismissal and busy state', () => {
  it('cancels without requesting deletion', () => {
    const { props } = renderDialog();

    fireEvent.click(getCancelButton());

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('closes using the close button without deleting', () => {
    const { props } = renderDialog();

    fireEvent.click(getCloseButton());

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('closes when the backdrop is clicked', () => {
    const { props } = renderDialog();

    fireEvent.mouseDown(
      getDialog().parentElement
    );

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('does not close when the dialog itself is clicked', () => {
    const { props } = renderDialog();

    fireEvent.mouseDown(getDialog());

    expect(props.onClose).not.toHaveBeenCalled();
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('closes using Escape when not busy', () => {
    const { props } = renderDialog();

    fireEvent.keyDown(getDialog(), {
      key: 'Escape'
    });

    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('disables all controls during external submission', () => {
    const { props } = renderDialog({
      submitting: true
    });

    const confirm = screen.getByRole('button', {
      name: 'Deleting...'
    });

    expect(confirm.disabled).toBe(true);
    expect(getCancelButton().disabled).toBe(true);
    expect(getCloseButton().disabled).toBe(true);

    expect(
      getDialog().getAttribute('aria-busy')
    ).toBe('true');

    fireEvent.click(confirm);

    expect(props.onConfirm).not.toHaveBeenCalled();
  });

  it('disables all controls during an active deletion', async () => {
    const request = createDeferred();

    renderDialog({
      onConfirm: vi.fn(() => request.promise)
    });

    fireEvent.click(getConfirmButton());

    expect(
      screen.getByRole('button', {
        name: 'Deleting...'
      }).disabled
    ).toBe(true);

    expect(getCancelButton().disabled).toBe(true);
    expect(getCloseButton().disabled).toBe(true);

    expect(
      getDialog().getAttribute('aria-busy')
    ).toBe('true');

    await act(async () => {
      request.resolve(null);
    });
  });

  it('prevents duplicate deletion requests', async () => {
    const request = createDeferred();

    const { props } = renderDialog({
      onConfirm: vi.fn(() => request.promise)
    });

    const confirm = getConfirmButton();

    act(() => {
      confirm.click();
      confirm.click();
      confirm.click();
    });

    expect(props.onConfirm).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve(null);
    });

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('blocks dismissal during an active deletion', async () => {
    const request = createDeferred();

    const { props } = renderDialog({
      onConfirm: vi.fn(() => request.promise)
    });

    fireEvent.click(getConfirmButton());

    fireEvent.click(getCancelButton());
    fireEvent.click(getCloseButton());

    fireEvent.keyDown(getDialog(), {
      key: 'Escape'
    });

    fireEvent.mouseDown(
      getDialog().parentElement
    );

    expect(props.onClose).not.toHaveBeenCalled();

    await act(async () => {
      request.resolve(null);
    });

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it('restores enabled controls after a failed deletion', async () => {
    renderDialog({
      onConfirm: vi.fn().mockRejectedValue(
        new Error('Request failed')
      )
    });

    fireEvent.click(getConfirmButton());

    await screen.findByRole('alert');

    expect(getConfirmButton().disabled).toBe(false);
    expect(getCancelButton().disabled).toBe(false);
    expect(getCloseButton().disabled).toBe(false);

    expect(
      getDialog().getAttribute('aria-busy')
    ).toBe('false');
  });
});

describe('TaskDeleteDialog - keyboard accessibility', () => {
  it('initially focuses the safer Cancel action', () => {
    renderDialog();

    expect(
      document.activeElement
    ).toBe(getCancelButton());
  });

  it('associates the dialog with its title and description', () => {
    renderDialog();

    const dialog = getDialog();

    const title = document.getElementById(
      dialog.getAttribute('aria-labelledby')
    );

    const description = document.getElementById(
      dialog.getAttribute('aria-describedby')
    );

    expect(title.textContent).toContain('Delete task?');

    expect(description.textContent).toContain(
      task.title
    );
  });

  it('wraps forward Tab from the last to the first control', () => {
    renderDialog();

    getConfirmButton().focus();

    fireEvent.keyDown(getConfirmButton(), {
      key: 'Tab'
    });

    expect(
      document.activeElement
    ).toBe(getCloseButton());
  });

  it('wraps reverse Tab from the first to the last control', () => {
    renderDialog();

    getCloseButton().focus();

    fireEvent.keyDown(getCloseButton(), {
      key: 'Tab',
      shiftKey: true
    });

    expect(
      document.activeElement
    ).toBe(getConfirmButton());
  });

  it('redirects forward Tab from the dialog to its first control', () => {
    renderDialog();

    getDialog().focus();

    fireEvent.keyDown(getDialog(), {
      key: 'Tab'
    });

    expect(
      document.activeElement
    ).toBe(getCloseButton());
  });

  it('redirects reverse Tab from the dialog to its last control', () => {
    renderDialog();

    getDialog().focus();

    fireEvent.keyDown(getDialog(), {
      key: 'Tab',
      shiftKey: true
    });

    expect(
      document.activeElement
    ).toBe(getConfirmButton());
  });

  it('retains focus inside the dialog while busy', () => {
    renderDialog({
      submitting: true
    });

    getDialog().focus();

    fireEvent.keyDown(getDialog(), {
      key: 'Tab'
    });

    expect(
      document.activeElement
    ).toBe(getDialog());
  });

  it('restores previous focus when the dialog unmounts', () => {
    const trigger = document.createElement('button');

    trigger.textContent = 'Open deletion dialog';

    document.body.appendChild(trigger);

    try {
      trigger.focus();

      const { unmount } = renderDialog();

      expect(
        document.activeElement
      ).toBe(getCancelButton());

      unmount();

      expect(
        document.activeElement
      ).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });
});
