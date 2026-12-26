import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import { createLogger } from '../../src/config/logger.js';

function buildApp({
  databaseAvailable = true,
  shuttingDown = false
} = {}) {
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DB_PASSWORD: 'unit-test-placeholder',
    APP_VERSION: '2.0.0'
  });

  const logger = createLogger(config);

  const pool = {
    async query(sql) {
      if (!databaseAvailable) {
        throw new Error('Simulated database outage');
      }

      assert.equal(sql, 'SELECT 1');

      return {
        rows: [{ '?column?': 1 }]
      };
    }
  };

  return createApp({
    config,
    logger,
    pool,
    isShuttingDown: () => shuttingDown
  });
}

test('health endpoint returns HTTP 200', async () => {
  const response = await request(buildApp())
    .get('/healthz')
    .expect(200);

  assert.equal(response.body.status, 'healthy');
  assert.equal(response.body.service, 'taskflow-backend');
});

test('readiness succeeds when database is available', async () => {
  const response = await request(buildApp())
    .get('/readyz')
    .expect(200);

  assert.equal(response.body.status, 'ready');
  assert.equal(response.body.checks.database, 'up');
});

test('readiness fails when database is unavailable', async () => {
  const response = await request(buildApp({
    databaseAvailable: false
  }))
    .get('/readyz')
    .expect(503);

  assert.equal(response.body.status, 'not_ready');
  assert.equal(response.body.checks.database, 'down');
});

test('liveness remains healthy during database outage', async () => {
  const response = await request(buildApp({
    databaseAvailable: false
  }))
    .get('/healthz')
    .expect(200);

  assert.equal(response.body.status, 'healthy');
});

test('readiness fails during graceful shutdown', async () => {
  const response = await request(buildApp({
    shuttingDown: true
  }))
    .get('/readyz')
    .expect(503);

  assert.equal(response.body.reason, 'shutting_down');
});

test('version endpoint returns application version', async () => {
  const response = await request(buildApp())
    .get('/version')
    .expect(200);

  assert.equal(response.body.version, '2.0.0');
});

test('metrics endpoint exposes HTTP request metrics', async () => {
  const app = buildApp();

  await request(app)
    .get('/healthz')
    .expect(200);

  const response = await request(app)
    .get('/metrics')
    .expect(200);

  assert.match(
    response.text,
    /taskflow_http_requests_total/
  );

  assert.match(
    response.text,
    /taskflow_http_request_duration_seconds/
  );
});

test('invalid project creation returns HTTP 400', async () => {
  const response = await request(buildApp())
    .post('/api/projects')
    .send({ name: '' })
    .expect(400);

  assert.equal(
    response.body.error.code,
    'VALIDATION_ERROR'
  );
});

test('invalid task creation returns HTTP 400', async () => {
  const response = await request(buildApp())
    .post('/api/tasks')
    .send({ title: '' })
    .expect(400);

  assert.equal(
    response.body.error.code,
    'VALIDATION_ERROR'
  );
});

test('invalid project identifier returns HTTP 400', async () => {
  await request(buildApp())
    .get('/api/projects/invalid')
    .expect(400);
});

test('invalid task pagination returns HTTP 400', async () => {
  await request(buildApp())
    .get('/api/tasks?page=0')
    .expect(400);
});

test('unknown route returns HTTP 404', async () => {
  const response = await request(buildApp())
    .get('/unknown-route')
    .expect(404);

  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('malformed JSON returns HTTP 400', async () => {
  const response = await request(buildApp())
    .post('/api/projects')
    .set('Content-Type', 'application/json')
    .send('{"name":')
    .expect(400);

  assert.equal(response.body.error.code, 'INVALID_JSON');
});

test('HTTP responses include a request identifier', async () => {
  const response = await request(buildApp())
    .get('/healthz')
    .expect(200);

  assert.ok(response.headers['x-request-id']);
});
