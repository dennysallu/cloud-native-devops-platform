import express from 'express';
import helmet from 'helmet';

import {
  createRequestLogger
} from './middleware/request-logger.js';

import {
  notFoundHandler,
  errorHandler
} from './middleware/error-handler.js';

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
  isShuttingDown = () => false
}) {
  const app = express();

  app.disable('x-powered-by');

  app.use(createRequestLogger(logger));

  app.use(helmet());

  app.use(express.json({
    limit: '100kb'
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
