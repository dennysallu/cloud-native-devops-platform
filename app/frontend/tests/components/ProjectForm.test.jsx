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
  ProjectForm
} from '../../src/components/ProjectForm.jsx';

import {
  ApiError
} from '../../src/api/client.js';

const existingProject = {
  id: 11,
  name: 'Personal',
  description: 'Personal tasks and everyday priorities'
};

function renderForm(overrides = {}) {
  const props = {
    onSubmit: vi.fn().mockResolvedValue({
      id: 12,
      name: 'Engineering'
    }),
    onClose: vi.fn(),
    onClearError: vi.fn(),
    ...overrides
  };

  const view = render(
    <ProjectForm {...props} />
  );

  return {
    ...view,
    ...props
  };
}

function nameField() {
  return screen.getByRole('textbox', {
    name: /project name/i
  });
}

function descriptionField() {
  return screen.getByRole('textbox', {
    name: /description/i
  });
}

function enterDetails(name, description = '') {
  fireEvent.change(nameField(), {
    target: { value: name }
  });

  fireEvent.change(descriptionField(), {
    target: { value: description }
  });
}

function submitForm() {
  const form = nameField().closest('form');

  fireEvent.submit(form);
}

function deferred() {
  let resolve;

  const promise = new Promise(res => {
    resolve = res;
  });

  return { promise, resolve };
}

describe('ProjectForm - initial rendering', () => {
  it('renders an empty form in create mode', () => {
    renderForm();

    expect(
      screen.getByRole('dialog', {
        name: 'Create a project'
      })
    ).toBeTruthy();

    expect(nameField().value).toBe('');
    expect(descriptionField().value).toBe('');

    expect(
      screen.getByRole('button', {
        name: 'Create project'
      })
    ).toBeTruthy();
  });

  it('focuses the project name when opened', () => {
    renderForm();

    expect(document.activeElement).toBe(
      nameField()
    );
  });

  it('populates existing values in edit mode', () => {
    renderForm({
      project: existingProject
    });

    expect(
      screen.getByRole('dialog', {
        name: 'Edit project'
      })
    ).toBeTruthy();

    expect(nameField().value).toBe(
      existingProject.name
    );

    expect(descriptionField().value).toBe(
      existingProject.description
    );

    expect(
      screen.getByRole('button', {
        name: 'Save changes'
      })
    ).toBeTruthy();
  });
});

describe('ProjectForm - validation', () => {
  it('rejects empty or whitespace-only project names', () => {
    const { onSubmit } = renderForm();

    enterDetails('   ');
    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('Project name is required');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects names exceeding 120 characters', () => {
    const { onSubmit } = renderForm();

    expect(nameField().maxLength).toBe(120);

    enterDetails('A'.repeat(121));
    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('120 characters');

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects descriptions exceeding 500 characters', () => {
    const { onSubmit } = renderForm();

    expect(descriptionField().maxLength).toBe(500);

    enterDetails(
      'Engineering',
      'A'.repeat(501)
    );

    submitForm();

    expect(
      screen.getByRole('alert').textContent
    ).toContain('500 characters');

    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('ProjectForm - successful submission', () => {
  it('normalizes input and closes after a successful save', async () => {
    const {
      onSubmit,
      onClose
    } = renderForm();

    enterDetails(
      '  Engineering  ',
      '  Infrastructure tasks  '
    );

    submitForm();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Engineering',
      description: 'Infrastructure tasks'
    });
  });

  it('supports updating an existing project', async () => {
    const {
      onSubmit,
      onClose
    } = renderForm({
      project: existingProject
    });

    enterDetails(
      'Personal Projects',
      'Updated description'
    );

    submitForm();

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'Personal Projects',
      description: 'Updated description'
    });
  });
});

describe('ProjectForm - error handling', () => {
  it('preserves input and displays backend errors', async () => {
    const error = new ApiError(
      'Project name already exists',
      {
        status: 409,
        code: 'PROJECT_NAME_CONFLICT'
      }
    );

    const {
      onClose
    } = renderForm({
      onSubmit: vi.fn().mockRejectedValue(error)
    });

    enterDetails(
      'Personal',
      'My project description'
    );

    submitForm();

    await waitFor(() => {
      expect(
        screen.getByRole('alert').textContent
      ).toContain('Project name already exists');
    });

    expect(nameField().value).toBe('Personal');

    expect(descriptionField().value).toBe(
      'My project description'
    );

    expect(onClose).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Create project'
      }).disabled
    ).toBe(false);
  });

  it('clears validation errors when input changes', () => {
    const {
      onClearError
    } = renderForm();

    submitForm();

    expect(
      screen.getByRole('alert')
    ).toBeTruthy();

    fireEvent.change(nameField(), {
      target: { value: 'Engineering' }
    });

    expect(
      screen.queryByRole('alert')
    ).toBeNull();

    expect(onClearError).toHaveBeenCalled();
  });
});

describe('ProjectForm - submission protection', () => {
  it('prevents duplicate submissions and closing while saving', async () => {
    const request = deferred();

    const {
      onSubmit,
      onClose
    } = renderForm({
      onSubmit: vi.fn().mockReturnValue(
        request.promise
      )
    });

    enterDetails('Engineering');

    submitForm();
    submitForm();

    expect(onSubmit).toHaveBeenCalledTimes(1);

    expect(nameField().disabled).toBe(true);
    expect(descriptionField().disabled).toBe(true);

    expect(
      screen.getByRole('button', {
        name: 'Saving...'
      }).disabled
    ).toBe(true);

    expect(
      screen.getByRole('button', {
        name: 'Cancel'
      }).disabled
    ).toBe(true);

    fireEvent.keyDown(
      screen.getByRole('dialog'),
      { key: 'Escape' }
    );

    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      request.resolve({
        id: 12,
        name: 'Engineering'
      });
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not close when the mutation is skipped', async () => {
    const {
      onClose
    } = renderForm({
      onSubmit: vi.fn().mockResolvedValue(
        undefined
      )
    });

    enterDetails('Engineering');

    await act(async () => {
      submitForm();
    });

    expect(onClose).not.toHaveBeenCalled();

    expect(
      screen.getByRole('button', {
        name: 'Create project'
      }).disabled
    ).toBe(false);
  });
});

describe('ProjectForm - dialog closing', () => {
  it('closes when Cancel is clicked', () => {
    const { onClose } = renderForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel'
      })
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when Escape is pressed', () => {
    const { onClose } = renderForm();

    fireEvent.keyDown(
      screen.getByRole('dialog'),
      { key: 'Escape' }
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes only when the backdrop itself is clicked', () => {
    const { onClose } = renderForm();

    const dialog = screen.getByRole('dialog');

    fireEvent.mouseDown(dialog);

    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(dialog.parentElement);

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('ProjectForm - keyboard accessibility', () => {
  it('wraps keyboard focus within the dialog', () => {
    renderForm();

    const first = screen.getByRole('button', {
      name: 'Close project dialog'
    });

    const last = screen.getByRole('button', {
      name: 'Create project'
    });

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

    trigger.textContent = 'New project';

    document.body.appendChild(trigger);

    try {
      trigger.focus();

      const { unmount } = renderForm();

      expect(document.activeElement).toBe(
        nameField()
      );

      unmount();

      expect(document.activeElement).toBe(trigger);
    } finally {
      trigger.remove();
    }
  });
});
