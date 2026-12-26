// Restrict HTTP method labels to a bounded set.
const HTTP_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
  'CONNECT',
  'TRACE'
]);

// Known operational endpoint paths.
const OPERATIONAL_ROUTES = new Set([
  '/healthz',
  '/readyz',
  '/version'
]);

// Normalize paths consistently with the current
// Express case-insensitive, non-strict routing.
function normalizePath(path) {
  return path.toLowerCase().replace(/\/$/, '') || '/';
}

// Return a bounded HTTP method label.
export function normalizeHttpMethod(method) {
  return HTTP_METHODS.has(method)
    ? method
    : 'OTHER';
}

// Classify requests using known application paths.
// Never return raw URLs or user-provided identifiers.
export function normalizeHttpRoute(path) {
  const normalized = normalizePath(path);

  if (OPERATIONAL_ROUTES.has(normalized)) {
    return normalized;
  }

  if (normalized === '/api/projects') {
    return '/api/projects';
  }

  if (normalized === '/api/tasks') {
    return '/api/tasks';
  }

  if (/^\/api\/projects\/[^/]+$/.test(normalized)) {
    return '/api/projects/:id';
  }

  if (/^\/api\/tasks\/[^/]+$/.test(normalized)) {
    return '/api/tasks/:id';
  }

  return 'unmatched';
}

// Record HTTP request lifecycle metrics.
export function createHttpMetricsMiddleware(metrics) {
  const {
    httpRequestsTotal,
    httpRequestDuration,
    httpRequestsInFlight,
    httpRequestsAbortedTotal
  } = metrics;

  return function httpMetrics(req, res, next) {
    // Monitoring scrapes must not distort
    // application HTTP traffic measurements.
    if (normalizePath(req.path) === '/metrics') {
      return next();
    }

    const method = normalizeHttpMethod(req.method);
    const route = normalizeHttpRoute(req.path);

    const startedAt = process.hrtime.bigint();

    let finalized = false;

    httpRequestsInFlight.inc();

    function finalize(completed) {
      // Both finish and close may be emitted.
      // Update metrics only once per request.
      if (finalized) {
        return;
      }

      finalized = true;

      res.removeListener('finish', onFinish);
      res.removeListener('close', onClose);

      httpRequestsInFlight.dec();

      if (!completed) {
        httpRequestsAbortedTotal.inc();
        return;
      }

      const durationSeconds =
        Number(process.hrtime.bigint() - startedAt) / 1e9;

      const labels = {
        method,
        route,
        status_code: String(res.statusCode)
      };

      httpRequestsTotal.inc(labels);

      httpRequestDuration.observe(
        labels,
        durationSeconds
      );
    }

    function onFinish() {
      finalize(true);
    }

    function onClose() {
      finalize(res.writableFinished);
    }

    res.once('finish', onFinish);
    res.once('close', onClose);

    return next();
  };
}
