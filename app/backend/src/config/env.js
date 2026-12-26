import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  PORT: z.coerce.number()
    .int()
    .min(1)
    .max(65535)
    .default(3000),

  HOST: z.string().min(1).default('0.0.0.0'),

  LOG_LEVEL: z
    .enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'])
    .default('info'),

  DB_HOST: z.string().min(1).default('localhost'),

  DB_PORT: z.coerce.number()
    .int()
    .min(1)
    .max(65535)
    .default(5432),

  DB_NAME: z.string().min(1).default('taskflow'),

  DB_USER: z.string().min(1).default('taskflow'),

  DB_PASSWORD: z.string().min(1),

  DB_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),

  DB_POOL_MAX: z.coerce.number()
    .int()
    .min(1)
    .max(100)
    .default(10),

  APP_VERSION: z.string().min(1).default('2.0.0'),

  SHUTDOWN_TIMEOUT_MS: z.coerce.number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000)
});

export function loadConfig(source = process.env) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const invalidFields = result.error.issues
      .map((issue) => issue.path.join('.'))
      .join(', ');

    throw new Error(
      `Invalid environment configuration: ${invalidFields}`
    );
  }

  return Object.freeze(result.data);
}
