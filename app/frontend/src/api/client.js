// Common HTTP error returned by the TaskFlow API.
export class ApiError extends Error {
  constructor(message, {
    status = 0,
    code = 'REQUEST_FAILED',
    requestId = null
  } = {}) {
    super(message);

    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
}

// All browser API requests use the same origin.
// Nginx will forward /api requests to the backend.
const API_BASE_URL = '/api';

export async function apiRequest(path, {
  method = 'GET',
  body,
  signal
} = {}) {
  const headers = {
    Accept: 'application/json'
  };

  const options = {
    method,
    headers,
    signal
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL}${path}`,
      options
    );
  } catch (error) {
    // Preserve cancellation so React can ignore
    // obsolete or intentionally cancelled requests.
    if (signal?.aborted || error.name === 'AbortError') {
      throw error;
    }

    throw new ApiError(
      'Unable to connect to TaskFlow. Please try again.',
      {
        code: 'NETWORK_ERROR'
      }
    );
  }

  const requestId = response.headers.get('X-Request-ID');

  // Successful DELETE operations return no body.
  if (response.status === 204) {
    return null;
  }

  const contentType =
    response.headers.get('Content-Type') || '';

  let payload = null;

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch (error) {
      if (signal?.aborted || error.name === 'AbortError') {
        throw error;
      }

      throw new ApiError(
        'The server returned an invalid response.',
        {
          status: response.status,
          code: 'INVALID_RESPONSE',
          requestId
        }
      );
    }
  }

  if (!response.ok) {
    throw new ApiError(
      payload?.error?.message ||
        'The request could not be completed. Please try again.',
      {
        status: response.status,
        code: payload?.error?.code || 'HTTP_ERROR',
        requestId:
          payload?.error?.requestId || requestId
      }
    );
  }

  if (payload === null) {
    throw new ApiError(
      'The server returned an unexpected response.',
      {
        status: response.status,
        code: 'INVALID_RESPONSE',
        requestId
      }
    );
  }

  return payload;
}
