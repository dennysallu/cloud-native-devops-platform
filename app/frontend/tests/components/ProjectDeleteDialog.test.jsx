import {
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
  waitFor
} from '@testing-library/react';

import {
  ProjectDeleteDialog
} from '../../src/components/ProjectDeleteDialog.jsx';

import {
  ApiError
} from '../../src/api/client.js';

const project = {
  id: 12,
  name: 'Engineering',
  description: 'Infrastructure tasks'
};

function renderDialog(overrides = {}) {
  const props = {
    project,
    onConfirm: vi.fn().mockResolvedValue(null),
    onClose: vi.fn(),
    ...overrides
  };

  const view = render(
    <ProjectDeleteDialog {...props} />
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

function dialog() {
  return screen.getByRole('alertdialog');
}

function deferred() {
  let resolve;
  let reject;

  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

describe('ProjectDeleteDialog - rendering', () => {
  it('renders the project name and deletion warning', () => {
    renderDialog();

    expect(dialog().textContent).toContain(
      'Engineering'
    );

    expect(dialog().textContent).toContain(
      'This action cannot be undone.'
    );

    expect(dialog().textContent).toContain(
      'Projects containing tasks cannot be deleted.'
    );

    expect(
      dialog().getAttribute('aria-modal')
    ).toBe('true');
  });

  it('focuses the Cancel button by default', () => {
    renderDialog();

    expect(document.activeElement).toBe(
      button('Cancel')
    );
  });
});

describe('ProjectDeleteDialog - cancellation', () => {
  it('closes without deletion when Cancel is clicked', () => {
    const { onClose, onConfirm } = renderDialog();

    fireEvent.click(button('Cancel'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes without deletion when Escape is pressed', () => {
    const { onClose, onConfirm } = renderDialog();

    fireEvent.keyDown(dialog(), {
      key: 'Escape'
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes without deletion using the close button', () => {
    const { onClose, onConfirm } = renderDialog();

    fireEvent.click(button('Close dialog'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('closes only when the backdrop itself is clicked', () => {
    const { onClose, onConfirm } = renderDialog();

    fireEvent.mouseDown(dialog());

    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(dialog().parentElement);

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe('ProjectDeleteDialog - deletion results', () => {
  it('closes after the backend confirms deletion', async () => {
    const { onConfirm, onClose } = renderDialog();

    fireEvent.click(button('Delete project'));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(12);
  });

  it('displays a backend conflict without closing', async () => {
    const onConfirm = vi.fn().mockRejectedValue(
      new ApiError(
        'Project contains tasks',
        {
          status: 409,
          code: 'PROJECT_HAS_TASKS'
        }
      )
    );

    const { onClose } = renderDialog({ onConfirm });

    fireEvent.click(button('Delete project'));

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Project contains tasks'
    );

    expect(onClose).not.toHaveBeenCalled();

    expect(button('Delete project').disabled)
      .toBe(false);
  });

  it('allows retry after a failed deletion', async () => {
    const onConfirm = vi.fn()
      .mockRejectedValueOnce(
        new Error('Network unavailable')
      )
      .mockResolvedValueOnce(null);

    const { onClose } = renderDialog({ onConfirm });

    fireEvent.click(button('Delete project'));

    await screen.findByRole('alert');

    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(button('Delete project'));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it('does not close when deletion is skipped', async () => {
    const onConfirm = vi.fn()
      .mockResolvedValue(undefined);

    const { onClose } = renderDialog({ onConfirm });

    fireEvent.click(button('Delete project'));

    const alert = await screen.findByRole('alert');

    expect(alert.textContent).toContain(
      'Deletion was not confirmed.'
    );

    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('ProjectDeleteDialog - submission protection', () => {
  it('disables conflicting actions while deletion is pending', async () => {
    const request = deferred();

    const onConfirm = vi.fn()
      .mockReturnValue(request.promise);

    const { onClose } = renderDialog({ onConfirm });

    fireEvent.click(button('Delete project'));

    expect(button('Deleting...').disabled).toBe(true);
    expect(button('Cancel').disabled).toBe(true);
    expect(button('Close dialog').disabled).toBe(true);

    expect(
      dialog().getAttribute('aria-busy')
    ).toBe('true');

    fireEvent.keyDown(dialog(), {
      key: 'Escape'
    });

    fireEvent.mouseDown(dialog().parentElement);

    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      request.resolve(null);
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('prevents duplicate deletion requests', async () => {
    const request = deferred();

    const onConfirm = vi.fn()
      .mockReturnValue(request.promise);

    renderDialog({ onConfirm });

    const confirmButton = button('Delete project');

    fireEvent.click(confirmButton);
    fireEvent.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve(null);
    });
  });
});

describe('ProjectDeleteDialog - keyboard accessibility', () => {
  it('wraps keyboard focus within the dialog', () => {
    renderDialog();

    const first = button('Close dialog');
    const last = button('Delete project');

    last.focus();

    fireEvent.keyDown(last, {
      key: 'Tab'
    });

    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(first, {
      key: 'Tab',
      shiftKey: true
    });

    expect(document.activeElement).toBe(last);
  });

  it('restores previous focus when unmounted', () => {
    const trigger = document.createElement('button');

    trigger.textContent = 'Open deletion dialog';

    document.body.appendChild(trigger);
    trigger.focus();

    const { unmount } = renderDialog();

    expect(document.activeElement).toBe(
      button('Cancel')
    );

    unmount();

    expect(document.activeElement).toBe(trigger);

    trigger.remove();
  });
});
