import pino from 'pino';

export function createLogger(config) {
  return pino({
    level: config.LOG_LEVEL,

    base: {
      service: 'taskflow-backend',
      version: config.APP_VERSION,
      environment: config.NODE_ENV
    },

    timestamp: pino.stdTimeFunctions.isoTime,

    redact: {
      paths: [
        'password',
        'DB_PASSWORD',
        'token',
        'authorization',
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        'req.body.password',
        'req.body.token'
      ],
      censor: '[REDACTED]'
    }
  });
}
