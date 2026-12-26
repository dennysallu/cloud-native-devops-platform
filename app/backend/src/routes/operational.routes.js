import { Router } from 'express';

import {
  checkDatabaseConnection
} from '../database/pool.js';

export function createOperationalRouter({
  config,
  pool,
  isShuttingDown = () => false
}) {
  const router = Router();

  router.get('/healthz', (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      service: 'taskflow-backend'
    });
  });

  router.get('/readyz', async (req, res) => {
    if (isShuttingDown()) {
      return res.status(503).json({
        status: 'not_ready',
        reason: 'shutting_down'
      });
    }

    try {
      await checkDatabaseConnection(pool);

      return res.status(200).json({
        status: 'ready',
        checks: {
          database: 'up'
        }
      });
    } catch (error) {
      req.log?.warn(
        { errorCode: error.code },
        'Database readiness check failed'
      );

      return res.status(503).json({
        status: 'not_ready',
        checks: {
          database: 'down'
        }
      });
    }
  });

  router.get('/version', (_req, res) => {
    res.status(200).json({
      service: 'taskflow-backend',
      version: config.APP_VERSION
    });
  });

  return router;
}
