import {
  CalendarDays,
  Check,
  Folder,
  Pencil,
  Trash2
} from 'lucide-react';

import {
  formatDueDate,
  getTodayDateString,
  isTaskOverdue
} from '../utils/dates.js';

const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'Completed'
];

const PRIORITY_CLASSES = {
  Low: 'priority-low',
  Medium: 'priority-medium',
  High: 'priority-high'
};

const STATUS_CLASSES = {
  'To Do': 'status-todo',
  'In Progress': 'status-in-progress',
  Completed: 'status-completed'
};

export function TaskList({
  tasks = [],
  today = getTodayDateString(),
  loading = false,
  mutating = false,
  disabled = false,
  onEditTask,
  onDeleteTask,
  onStatusChange
}) {
  const actionsDisabled =
    loading || mutating || disabled;

  function changeStatus(task, nextStatus) {
    if (
      actionsDisabled ||
      !TASK_STATUSES.includes(nextStatus) ||
      nextStatus === task.status
    ) {
      return;
    }

    onStatusChange?.(
      task.id,
      nextStatus
    );
  }

  function toggleCompletion(task) {
    const nextStatus =
      task.status === 'Completed'
        ? 'To Do'
        : 'Completed';

    changeStatus(task, nextStatus);
  }

  return (
    <div
      className="task-list task-list-v2"
      role="list"
      aria-label="Tasks"
      aria-busy={loading || mutating}
    >
      {tasks.map(task => {
        const completed =
          task.status === 'Completed';

        const overdue =
          isTaskOverdue(task, today);

        const dueDateLabel =
          formatDueDate(task.dueDate);

        const priorityClass =
          PRIORITY_CLASSES[task.priority] || '';

        const statusClass =
          STATUS_CLASSES[task.status] || '';

        return (
          <article
            key={task.id}
            className={
              `task-row task-row-v2 ${
                completed ? 'is-complete' : ''
              }`
            }
            role="listitem"
            aria-label={task.title}
          >
            <button
              type="button"
              className={
                `complete-button ${
                  completed ? 'checked' : ''
                }`
              }
              aria-label={
                completed
                  ? `Reopen task ${task.title}`
                  : `Complete task ${task.title}`
              }
              aria-pressed={completed}
              title={
                completed
                  ? 'Reopen task'
                  : 'Mark as completed'
              }
              disabled={
                actionsDisabled ||
                !onStatusChange
              }
              onClick={() =>
                toggleCompletion(task)
              }
            >
              {completed && (
                <Check
                  size={15}
                  strokeWidth={3}
                  aria-hidden="true"
                />
              )}
            </button>

            <div className="task-copy">
              <div className="task-title-line">
                <h3>{task.title}</h3>

                <span
                  className={
                    `priority ${priorityClass}`
                  }
                  aria-label={
                    `Priority: ${task.priority}`
                  }
                >
                  {task.priority}
                </span>
              </div>

              {task.description && (
                <p>{task.description}</p>
              )}

              <div className="task-metadata">
                {task.projectName && (
                  <span className="task-project">
                    <Folder
                      size={13}
                      aria-hidden="true"
                    />

                    <span>{task.projectName}</span>
                  </span>
                )}

                {dueDateLabel && (
                  <span
                    className={
                      `due-date ${
                        overdue ? 'overdue' : ''
                      }`
                    }
                  >
                    <CalendarDays
                      size={13}
                      aria-hidden="true"
                    />

                    <time dateTime={task.dueDate}>
                      {dueDateLabel}
                    </time>

                    {overdue && (
                      <span>· Overdue</span>
                    )}
                  </span>
                )}
              </div>
            </div>

            <div className="task-status-control">
              <select
                className={
                  `task-status-select ${statusClass}`
                }
                aria-label={
                  `Status for ${task.title}`
                }
                value={task.status}
                disabled={
                  actionsDisabled ||
                  !onStatusChange
                }
                onChange={event =>
                  changeStatus(
                    task,
                    event.target.value
                  )
                }
              >
                {TASK_STATUSES.map(status => (
                  <option
                    key={status}
                    value={status}
                  >
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="task-actions">
              <button
                type="button"
                className="icon-button"
                aria-label={`Edit task ${task.title}`}
                title="Edit task"
                disabled={
                  actionsDisabled ||
                  !onEditTask
                }
                onClick={() => {
                  if (!actionsDisabled) {
                    onEditTask?.(task);
                  }
                }}
              >
                <Pencil
                  size={16}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                className="icon-button delete-button"
                aria-label={
                  `Delete task ${task.title}`
                }
                title="Delete task"
                disabled={
                  actionsDisabled ||
                  !onDeleteTask
                }
                onClick={() => {
                  if (!actionsDisabled) {
                    onDeleteTask?.(task);
                  }
                }}
              >
                <Trash2
                  size={16}
                  aria-hidden="true"
                />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
