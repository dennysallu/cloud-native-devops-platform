import { apiRequest } from './client.js';

// Retrieve all available projects.
export async function listProjects({ signal } = {}) {
  const response = await apiRequest('/projects', {
    signal
  });

  return response.data;
}

// Retrieve an individual project.
export async function getProject(id, { signal } = {}) {
  const response = await apiRequest(
    `/projects/${encodeURIComponent(id)}`,
    {
      signal
    }
  );

  return response.data;
}

// Create a new project.
export async function createProject(data, {
  signal
} = {}) {
  const response = await apiRequest('/projects', {
    method: 'POST',
    body: data,
    signal
  });

  return response.data;
}

// Update an existing project.
export async function updateProject(id, data, {
  signal
} = {}) {
  const response = await apiRequest(
    `/projects/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: data,
      signal
    }
  );

  return response.data;
}

// Delete an existing empty project.
export async function deleteProject(id, {
  signal
} = {}) {
  return apiRequest(
    `/projects/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      signal
    }
  );
}
