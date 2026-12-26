import { ApiError } from './client.js';
import { listTasks } from './tasks.js';

import {
  getTodayDateString,
  isValidDateOnly
} from '../utils/dates.js';

// Retrieve the number of matching tasks without
// downloading the complete dataset.
export async function getTaskCount(
  filters = {},
  { signal } = {}
) {
  const response = await listTasks(
    {
      projectId: filters.projectId,
      status: filters.status,
      dueDate: filters.dueDate,
      page: 1,
      limit: 1
    },
    { signal }
  );

  const total = response?.pagination?.total;

  // Reject invalid metadata instead of displaying
  // misleading zero or negative counts.
  if (
    !Number.isSafeInteger(total) ||
    total < 0
  ) {
    throw new ApiError(
      'The server returned an invalid task count.',
      {
        code: 'INVALID_RESPONSE'
      }
    );
  }

  return total;
}

// Retrieve statistics independently of task-list
// search, priority, sorting and pagination.
export async function getTaskStatistics(
  {
    projectId = null,
    today = getTodayDateString()
  } = {},
  { signal } = {}
) {
  if (
    projectId !== null &&
    (
      !Number.isInteger(projectId) ||
      projectId < 1 ||
      projectId > 2147483647
    )
  ) {
    throw new TypeError(
      'A valid project ID is required.'
    );
  }

  if (!isValidDateOnly(today)) {
    throw new TypeError(
      'A valid calendar date is required.'
    );
  }

  const scope = projectId === null
    ? {}
    : { projectId };

  const [
    total,
    toDo,
    inProgress,
    completed,
    dueTodayToDo,
    dueTodayInProgress
  ] = await Promise.all([
    getTaskCount(
      scope,
      { signal }
    ),

    getTaskCount(
      {
        ...scope,
        status: 'To Do'
      },
      { signal }
    ),

    getTaskCount(
      {
        ...scope,
        status: 'In Progress'
      },
      { signal }
    ),

    getTaskCount(
      {
        ...scope,
        status: 'Completed'
      },
      { signal }
    ),

    getTaskCount(
      {
        ...scope,
        status: 'To Do',
        dueDate: today
      },
      { signal }
    ),

    getTaskCount(
      {
        ...scope,
        status: 'In Progress',
        dueDate: today
      },
      { signal }
    )
  ]);

  const dueToday =
    dueTodayToDo + dueTodayInProgress;

  // Independent requests may observe concurrent
  // database changes. Reject visibly inconsistent
  // results rather than presenting misleading counts.
  if (
    toDo + inProgress + completed !== total ||
    dueTodayToDo > toDo ||
    dueTodayInProgress > inProgress
  ) {
    throw new ApiError(
      'Task counts changed while loading statistics. Please refresh.',
      {
        code: 'INCONSISTENT_STATISTICS'
      }
    );
  }

  const completionPercentage = total === 0
    ? 0
    : Math.round((completed / total) * 10000) / 100;

  return {
    total,
    toDo,
    inProgress,
    completed,
    dueToday,
    completionPercentage
  };
}
