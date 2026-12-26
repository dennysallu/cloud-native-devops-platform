import { apiRequest } from './client.js';

// Query parameters supported by the backend Tasks API.
const TASK_QUERY_PARAMETERS = [
  'projectId',
  'status',
  'priority',
  'search',
  'dueDate',
  'sortBy',
  'sortOrder',
  'page',
  'limit'
];

// Convert task filters into a URL query string.
export function buildTaskQuery(filters = {}) {
  const params = new URLSearchParams();

  for (const key of TASK_QUERY_PARAMETERS) {
    const value = filters[key];

    // Omit filters that have not been selected.
    if (
      value === undefined ||
      value === null ||
      value === ''
    ) {
      continue;
    }

    // Search terms must not contain only whitespace.
    if (key === 'search') {
      const search = String(value).trim();

      if (search) {
        params.set(key, search);
      }

      continue;
    }

    params.set(key, String(value));
  }

  return params.toString();
}

// Retrieve tasks with filtering and pagination.
export async function listTasks(
  filters = {},
  { signal } = {}
) {
  const query = buildTaskQuery(filters);

  const path = query
    ? `/tasks?${query}`
    : '/tasks';

  // Preserve both data and pagination metadata.
  return apiRequest(path, {
    signal
  });
}

// Retrieve an individual task.
export async function getTask(id, {
  signal
} = {}) {
  const response = await apiRequest(
    `/tasks/${encodeURIComponent(id)}`,
    {
      signal
    }
  );

  return response.data;
}

// Create a new task.
export async function createTask(data, {
  signal
} = {}) {
  const response = await apiRequest('/tasks', {
    method: 'POST',
    body: data,
    signal
  });

  return response.data;
}

// Update an existing task.
export async function updateTask(id, data, {
  signal
} = {}) {
  const response = await apiRequest(
    `/tasks/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: data,
      signal
    }
  );

  return response.data;
}

// Delete an existing task.
export async function deleteTask(id, {
  signal
} = {}) {
  return apiRequest(
    `/tasks/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      signal
    }
  );
}
