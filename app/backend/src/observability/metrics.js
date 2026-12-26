import {
  Registry,
  Counter,
  Gauge,
  Histogram,
  collectDefaultMetrics
} from '@prometheus-io/client';

// Bounded labels shared by HTTP request metrics.
const HTTP_LABELS = [
  'method',
  'route',
  'status_code'
];

// Request duration buckets, measured in seconds.
const HTTP_DURATION_BUCKETS = [
  0.005,
  0.01,
  0.025,
  0.05,
  0.1,
  0.25,
  0.5,
  1,
  2.5,
  5,
  10
];

// Create an isolated application metrics registry.
export function createMetrics({
  enableDefaultMetrics = true
} = {}) {
  const registry = new Registry();

  // Collect Node.js process and runtime metrics.
  if (enableDefaultMetrics) {
    collectDefaultMetrics({
      register: registry
    });
  }

  // Count successfully completed HTTP response lifecycles,
  // including responses with client and server errors.
  const httpRequestsTotal = new Counter({
    name: 'taskflow_http_requests_total',

    help: 'Total number of completed HTTP requests',

    labelNames: HTTP_LABELS,

    registers: [registry]
  });

  // Record HTTP request processing durations.
  const httpRequestDuration = new Histogram({
    name: 'taskflow_http_request_duration_seconds',

    help: 'HTTP request duration in seconds',

    labelNames: HTTP_LABELS,

    buckets: HTTP_DURATION_BUCKETS,

    registers: [registry]
  });

  // Track HTTP requests currently being processed.
  const httpRequestsInFlight = new Gauge({
    name: 'taskflow_http_requests_in_flight',

    help: 'Current number of HTTP requests in progress',

    registers: [registry]
  });

  // Count requests terminated before response completion.
  const httpRequestsAbortedTotal = new Counter({
    name: 'taskflow_http_requests_aborted_total',

    help: 'Total number of HTTP requests aborted before completion',

    registers: [registry]
  });

  return {
    registry,
    httpRequestsTotal,
    httpRequestDuration,
    httpRequestsInFlight,
    httpRequestsAbortedTotal
  };
}
