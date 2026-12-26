import { loadConfig } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createDatabasePool } from './database/pool.js';
import { createApp } from './app.js';

async function startServer() {
  const config = loadConfig();
  const logger = createLogger(config);
  const pool = createDatabasePool(config, logger);

  let shuttingDown = false;

  const app = createApp({
    config,
    logger,
    pool,
    isShuttingDown: () => shuttingDown
  });

  const server = app.listen(
    config.PORT,
    config.HOST,
    () => {
      logger.info(
        {
          host: config.HOST,
          port: config.PORT
        },
        'TaskFlow backend started'
      );
    }
  );

  async function shutdown(reason, exitCode = 0) {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;

    logger.info(
      { reason },
      'Graceful shutdown initiated'
    );

    const shutdownTimer = setTimeout(() => {
      logger.error('Graceful shutdown timeout exceeded');
      process.exit(1);
    }, config.SHUTDOWN_TIMEOUT_MS);

    try {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') {
            reject(error);
          } else {
            resolve();
          }
        });
      });

      logger.info('HTTP server closed');

      await pool.end();

      logger.info('PostgreSQL connection pool closed');
      logger.info('Graceful shutdown completed');

      process.exitCode = exitCode;
    } catch (error) {
      logger.error(
        {
          errorType: error.name,
          errorCode: error.code
        },
        'Graceful shutdown failed'
      );

      process.exit(1);
    } finally {
      clearTimeout(shutdownTimer);
    }
  }

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });

  server.on('error', (error) => {
    logger.error(
      { errorCode: error.code },
      'HTTP server error'
    );

    void shutdown('SERVER_ERROR', 1);
  });
}

startServer().catch((error) => {
  console.error('Backend startup failed:', error.message);
  process.exitCode = 1;
});
