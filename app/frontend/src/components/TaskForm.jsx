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

const PRIORITIES = [
  'Low',
  'Medium',
  'High'
];

const STATUSES = [
  'To Do',
  'In Progress',
  'Completed'
];

const MAX_PROJECT_ID = 2147483647;

// Select an appropriate initial project without hardcoding IDs.
function getInitialProjectId(
  task,
  projects,
  selectedProjectId
) {
  if (task !== null) {
    return String(task.projectId ?? '');
  }

  const selectedProject = projects.find(
    project =>
      project.id === selectedProjectId
  );

  const personalProject = projects.find(
    project => project.name === 'Personal'
  );

  const defaultProject =
    selectedProject ??
    personalProject ??
    projects[0];

  return defaultProject
    ? String(defaultProject.id)
    : '';
}

// Validate calendar dates without timezone conversion.
function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] =
    value.split('-').map(Number);

  if (
    year < 1 ||
    year > 9999 ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return false;
  }

  const leapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31
  ];

  return day <= daysInMonth[month - 1];
}

export function TaskForm({
  task = null,
  projects = [],
  selectedProjectId = null,
  onSubmit,
  onClose,
  submitting = false,
  error = null,
  onClearError
}) {
  const editing = task !== null;

  const [form, setForm] = useState(() => ({
    title: task?.title ?? '',
    description: task?.description ?? '',
    projectId: getInitialProjectId(
      task,
      projects,
      selectedProjectId
    ),
    priority: task?.priority ?? 'Medium',
    status: task?.status ?? 'To Do',
    dueDate: task?.dueDate ?? ''
  }));

  const [validationError, setValidationError] =
    useState('');

  const [saving, setSaving] = useState(false);

  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const projectRef = useRef(null);
  const submitLockRef = useRef(false);

  const headingId = useId();
  const titleId = useId();
  const descriptionId = useId();
  const projectId = useId();
  const priorityId = useId();
  const statusId = useId();
  const dueDateId = useId();
  const errorId = useId();

  const busy = submitting || saving;

  const hasProjects = projects.length > 0;

  // Focus the title when opened and restore focus on close.
  useEffect(() => {
    const previousFocus = document.activeElement;

    titleRef.current?.focus();

    return () => {
      if (previousFocus instanceof HTMLElement) {
        previousFocus.focus();
      }
    };
  }, []);

  // Keep keyboard focus within the active dialog.
  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      requestClose();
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

  function updateField(field, value) {
    setForm(current => ({
      ...current,
      [field]: value
    }));

    clearErrors();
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

    const normalizedTitle = form.title.trim();

    const normalizedDescription =
      form.description.trim();

    const numericProjectId =
      Number(form.projectId);

    // Validate the task title.
    if (!normalizedTitle) {
      setValidationError(
        'Task title is required.'
      );

      titleRef.current?.focus();
      return;
    }

    if (normalizedTitle.length > 120) {
      setValidationError(
        'Task title must not exceed 120 characters.'
      );
      return;
    }

    if (normalizedTitle.includes('\u0000')) {
      setValidationError(
        'Task title contains an invalid character.'
      );
      return;
    }

    // Validate the optional description.
    if (normalizedDescription.length > 500) {
      setValidationError(
        'Description must not exceed 500 characters.'
      );
      return;
    }

    if (normalizedDescription.includes('\u0000')) {
      setValidationError(
        'Description contains an invalid character.'
      );
      return;
    }

    // Validate the selected project against available projects.
    if (
      !/^[1-9]\d*$/.test(form.projectId) ||
      !Number.isInteger(numericProjectId) ||
      numericProjectId > MAX_PROJECT_ID ||
      !projects.some(
        project => project.id === numericProjectId
      )
    ) {
      setValidationError(
        'Please select a valid project.'
      );

      projectRef.current?.focus();
      return;
    }

    if (!PRIORITIES.includes(form.priority)) {
      setValidationError(
        'Please select a valid priority.'
      );
      return;
    }

    if (!STATUSES.includes(form.status)) {
      setValidationError(
        'Please select a valid status.'
      );
      return;
    }

    if (
      form.dueDate !== '' &&
      !isValidCalendarDate(form.dueDate)
    ) {
      setValidationError(
        'Please enter a valid due date.'
      );
      return;
    }

    // Match the backend Tasks API request schema.
    const payload = {
      title: normalizedTitle,
      description: normalizedDescription,
      projectId: numericProjectId,
      priority: form.priority,
      status: form.status,
      dueDate: form.dueDate || null
    };

    submitLockRef.current = true;
    setSaving(true);

    try {
      const result = await onSubmit(payload);

      // Close only after a confirmed task response.
      if (
        result &&
        Number.isInteger(result.id) &&
        result.id > 0
      ) {
        onClose();
      } else {
        setValidationError(
          'The task save was not confirmed. ' +
          'Refresh the task list before trying again.'
        );
      }
    } catch (submitError) {
      setValidationError(
        submitError?.message ||
        'Unable to save the task. Please try again.'
      );
    } finally {
      submitLockRef.current = false;
      setSaving(false);
    }
  }

  const displayedError =
    validationError || error?.message;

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
        className="task-modal project-modal task-editor-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-busy={busy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">
              TASK DETAILS
            </span>

            <h2 id={headingId}>
              {editing
                ? 'Edit task'
                : 'Create a task'
              }
            </h2>

            <p className="project-form-subtitle">
              Organize your work and track your priorities.
            </p>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Close task dialog"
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

          {!hasProjects && (
            <p
              className="task-form-notice"
              role="status"
            >
              Create a project before adding a task.
            </p>
          )}

          <label
            className="field-label"
            htmlFor={titleId}
          >
            Task title <span>*</span>

            <input
              ref={titleRef}
              id={titleId}
              type="text"
              required
              maxLength={120}
              placeholder="What needs to get done?"
              value={form.title}
              disabled={busy}
              aria-describedby={
                displayedError ? errorId : undefined
              }
              onChange={event =>
                updateField(
                  'title',
                  event.target.value
                )
              }
            />

            <small className="field-counter">
              {form.title.length} / 120
            </small>
          </label>

          <label
            className="field-label"
            htmlFor={descriptionId}
          >
            Description
            <span className="optional">
              Optional
            </span>

            <textarea
              id={descriptionId}
              rows={3}
              maxLength={500}
              placeholder="Add a few details..."
              value={form.description}
              disabled={busy}
              onChange={event =>
                updateField(
                  'description',
                  event.target.value
                )
              }
            />

            <small className="field-counter">
              {form.description.length} / 500
            </small>
          </label>

          <label
            className="field-label"
            htmlFor={projectId}
          >
            Project <span>*</span>

            <select
              ref={projectRef}
              id={projectId}
              required
              value={form.projectId}
              disabled={busy || !hasProjects}
              onChange={event =>
                updateField(
                  'projectId',
                  event.target.value
                )
              }
            >
              <option value="">
                Select a project
              </option>

              {projects.map(project => (
                <option
                  key={project.id}
                  value={String(project.id)}
                >
                  {project.name}
                </option>
              ))}
            </select>
          </label>

          <div className="form-row">
            <label
              className="field-label"
              htmlFor={priorityId}
            >
              Priority

              <select
                id={priorityId}
                value={form.priority}
                disabled={busy}
                onChange={event =>
                  updateField(
                    'priority',
                    event.target.value
                  )
                }
              >
                {PRIORITIES.map(priority => (
                  <option
                    key={priority}
                    value={priority}
                  >
                    {priority}
                  </option>
                ))}
              </select>
            </label>

            <label
              className="field-label"
              htmlFor={statusId}
            >
              Status

              <select
                id={statusId}
                value={form.status}
                disabled={busy}
                onChange={event =>
                  updateField(
                    'status',
                    event.target.value
                  )
                }
              >
                {STATUSES.map(status => (
                  <option
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label
            className="field-label"
            htmlFor={dueDateId}
          >
            Due date
            <span className="optional">
              Optional
            </span>

            <input
              id={dueDateId}
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              value={form.dueDate}
              disabled={busy}
              onChange={event =>
                updateField(
                  'dueDate',
                  event.target.value
                )
              }
            />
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
              disabled={busy || !hasProjects}
            >
              {editing
                ? <Save size={17} />
                : <Plus size={17} />
              }

              {busy
                ? 'Saving...'
                : editing
                  ? 'Save changes'
                  : 'Create task'
              }
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
