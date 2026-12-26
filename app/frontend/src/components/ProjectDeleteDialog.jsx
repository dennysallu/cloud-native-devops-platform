import {
  useEffect,
  useId,
  useRef,
  useState
} from 'react';

import {
  Trash2,
  X
} from 'lucide-react';

export function ProjectDeleteDialog({
  project,
  onConfirm,
  onClose,
  submitting = false,
  error = null
}) {
  const [deleting, setDeleting] = useState(false);
  const [localError, setLocalError] = useState('');

  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const submitLockRef = useRef(false);

  const titleId = useId();
  const descriptionId = useId();

  const busy = submitting || deleting;

  const errorMessage =
    localError || error?.message || '';

  useEffect(() => {
    const previousFocus = document.activeElement;

    cancelRef.current?.focus();

    return () => {
      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }
    };
  }, []);

  function closeDialog() {
    if (!busy && !submitLockRef.current) {
      onClose();
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusable = Array.from(
      dialogRef.current?.querySelectorAll(
        'button:not([disabled])'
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

      if (event.shiftKey) {
        last.focus();
      } else {
        first.focus();
      }

      return;
    }

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  async function handleConfirm() {
    if (busy || submitLockRef.current) {
      return;
    }

    submitLockRef.current = true;
    setDeleting(true);
    setLocalError('');
    dialogRef.current?.focus();

    try {
      const result = await onConfirm(project.id);

      if (result === null) {
        onClose();
      } else {
        setLocalError(
          'Deletion was not confirmed. Please try again.'
        );
      }
    } catch (requestError) {
      setLocalError(
        requestError?.message ||
        'Unable to delete the project. Please try again.'
      );
    } finally {
      submitLockRef.current = false;
      setDeleting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) {
          closeDialog();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="task-modal project-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        aria-busy={busy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <div className="modal-heading">
          <div>
            <div className="project-delete-icon">
              <Trash2 size={23} />
            </div>

            <span className="eyebrow">
              PROJECT MANAGEMENT
            </span>

            <h2 id={titleId}>
              Delete project?
            </h2>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Close dialog"
            disabled={busy}
            onClick={closeDialog}
          >
            <X size={20} />
          </button>
        </div>

        <p
          id={descriptionId}
          className="project-delete-description"
        >
          Are you sure you want to delete{' '}
          <strong>{project.name}</strong>?
          This action cannot be undone.
        </p>

        <p className="project-delete-notice">
          Projects containing tasks cannot be deleted.
          Move or delete their tasks first.
        </p>

        {errorMessage && (
          <div className="form-error" role="alert">
            {errorMessage}
          </div>
        )}

        <div className="modal-actions">
          <button
            ref={cancelRef}
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={closeDialog}
          >
            Cancel
          </button>

          <button
            type="button"
            className="danger-button"
            disabled={busy}
            onClick={handleConfirm}
          >
            <Trash2 size={16} />
            {busy ? 'Deleting...' : 'Delete project'}
          </button>
        </div>
      </section>
    </div>
  );
}
