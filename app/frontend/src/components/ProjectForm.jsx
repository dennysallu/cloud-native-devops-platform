import {
  useEffect,
  useId,
  useRef,
  useState
} from 'react';

import {
  Plus,
  Save,
  X
} from 'lucide-react';

export function ProjectForm({
  project = null,
  onSubmit,
  onClose,
  submitting = false,
  error = null,
  onClearError
}) {
  const editing = project !== null;

  const [name, setName] = useState(project?.name ?? '');
  const [description, setDescription] = useState(
    project?.description ?? ''
  );

  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);

  const dialogRef = useRef(null);
  const nameRef = useRef(null);
  const submitLockRef = useRef(false);

  const titleId = useId();
  const nameId = useId();
  const descriptionId = useId();
  const errorId = useId();

  const busy = submitting || saving;

  // Focus the project name when the form opens.
  // Restore the previous focus when the form closes.
  useEffect(() => {
    const previousFocus = document.activeElement;

    nameRef.current?.focus();

    return () => {
      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }
    };
  }, []);

  // Prevent keyboard focus from leaving the modal.
  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();

      if (!busy && !submitLockRef.current) {
        onClose();
      }

      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = Array.from(
      dialogRef.current?.querySelectorAll(
        'button:not([disabled]), ' +
        'input:not([disabled]), ' +
        'textarea:not([disabled]), ' +
        'select:not([disabled]), ' +
        '[tabindex="0"]'
      ) ?? []
    );

    if (focusable.length === 0) {
      event.preventDefault();
      dialogRef.current?.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (!focusable.includes(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function clearErrors() {
    setValidationError('');
    onClearError?.();
  }

  function requestClose() {
    if (!busy && !submitLockRef.current) {
      onClose();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (busy || submitLockRef.current) {
      return;
    }

    clearErrors();

    const normalizedName = name.trim();
    const normalizedDescription = description.trim();

    if (!normalizedName) {
      setValidationError('Project name is required.');
      nameRef.current?.focus();
      return;
    }

    if (normalizedName.length > 120) {
      setValidationError(
        'Project name must not exceed 120 characters.'
      );
      return;
    }

    if (normalizedDescription.length > 500) {
      setValidationError(
        'Description must not exceed 500 characters.'
      );
      return;
    }

    submitLockRef.current = true;
    setSaving(true);

    try {
      const result = await onSubmit({
        name: normalizedName,
        description: normalizedDescription
      });

      if (result !== undefined) {
        onClose();
      }
    } catch (submitError) {
      setValidationError(
        submitError?.message ||
        'Unable to save the project. Please try again.'
      );
    } finally {
      submitLockRef.current = false;
      setSaving(false);
    }
  }

  const displayedError = validationError || error?.message;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          requestClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="task-modal project-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">
              PROJECT DETAILS
            </span>

            <h2 id={titleId}>
              {editing ? 'Edit project' : 'Create a project'}
            </h2>

            <p className="project-form-subtitle">
              Organize your tasks into a dedicated project.
            </p>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Close project dialog"
            disabled={busy}
            onClick={requestClose}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {displayedError && (
            <div
              id={errorId}
              className="form-error"
              role="alert"
            >
              {displayedError}
            </div>
          )}

          <label
            className="field-label"
            htmlFor={nameId}
          >
            Project name <span>*</span>

            <input
              ref={nameRef}
              id={nameId}
              type="text"
              required
              maxLength={120}
              placeholder="e.g. Cloud Infrastructure"
              value={name}
              disabled={busy}
              aria-describedby={
                displayedError ? errorId : undefined
              }
              onChange={event => {
                setName(event.target.value);
                clearErrors();
              }}
            />

            <small className="field-counter">
              {name.length} / 120
            </small>
          </label>

          <label
            className="field-label"
            htmlFor={descriptionId}
          >
            Description
            <span className="optional">Optional</span>

            <textarea
              id={descriptionId}
              rows={3}
              maxLength={500}
              placeholder="Describe the purpose of this project..."
              value={description}
              disabled={busy}
              onChange={event => {
                setDescription(event.target.value);
                clearErrors();
              }}
            />

            <small className="field-counter">
              {description.length} / 500
            </small>
          </label>

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={busy}
              onClick={requestClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={busy}
            >
              {editing
                ? <Save size={17} />
                : <Plus size={17} />
              }

              {busy
                ? 'Saving...'
                : editing
                  ? 'Save changes'
                  : 'Create project'
              }
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
