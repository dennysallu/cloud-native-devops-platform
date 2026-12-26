import express from 'express';
import helmet from 'helmet';

import {
  createRequestLogger
} from './middleware/request-logger.js';

import {
  createHttpMetricsMiddleware
} from './middleware/http-metrics.js';

import {
  notFoundHandler,
  errorHandler
} from './middleware/error-handler.js';

import {
  createMetrics
} from './observability/metrics.js';

import {
  createMetricsRouter
} from './routes/metrics.routes.js';

import {
  createOperationalRouter
} from './routes/operational.routes.js';

import {
  createProjectsRouter
} from './routes/projects.routes.js';

import {
  createTasksRouter
} from './routes/tasks.routes.js';

export function createApp({
  config,
  logger,
  pool,
  isShuttingDown = () => false,
  metrics = createMetrics()
}) {
  const app = express();

  app.disable('x-powered-by');

  app.use(createRequestLogger(logger));

  app.use(createHttpMetricsMiddleware(metrics));

  app.use(helmet());

  app.use(express.json({
    limit: '100kb'
  }));

  app.use(createMetricsRouter({
    registry: metrics.registry
  }));

  app.use(createOperationalRouter({
    config,
    pool,
    isShuttingDown
  }));

  app.use('/api/projects', createProjectsRouter({
    pool
  }));

  app.use('/api/tasks', createTasksRouter({
    pool
  }));

  app.use(notFoundHandler);

  app.use(errorHandler);

  return app;
}
