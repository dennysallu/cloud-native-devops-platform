import pg from 'pg';

const { Pool } = pg;

export function createDatabasePool(config, logger) {
  const pool = new Pool({
    host: config.DB_HOST,
    port: config.DB_PORT,
    database: config.DB_NAME,
    user: config.DB_USER,
    password: config.DB_PASSWORD,

    ssl: config.DB_SSL
      ? { rejectUnauthorized: true }
      : false,

    max: config.DB_POOL_MAX,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,

    application_name: 'taskflow-backend'
  });

  pool.on('error', (error) => {
    logger.error(
      { code: error.code },
      'Unexpected PostgreSQL idle connection error'
    );
  });

  return pool;
}

export async function checkDatabaseConnection(pool) {
  await pool.query('SELECT 1');
}
