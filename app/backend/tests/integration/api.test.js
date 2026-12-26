import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { loadConfig } from '../../src/config/env.js';
import { createLogger } from '../../src/config/logger.js';
import { createDatabasePool } from '../../src/database/pool.js';

test('PostgreSQL-backed API integration', {
  skip: process.env.RUN_DB_INTEGRATION !== 'true'
}, async (t) => {
  assert.equal(process.env.NODE_ENV, 'test');
  assert.equal(process.env.DB_HOST, 'taskflow-ci-db');
  assert.equal(process.env.DB_NAME, 'taskflow');
  assert.equal(process.env.DB_USER, 'taskflow');

  const config = loadConfig({
    ...process.env,
    LOG_LEVEL: 'silent'
  });

  const logger = createLogger(config);
  const pool = createDatabasePool(config, logger);
  const app = createApp({ config, logger, pool });
  const api = request(app);

  const suffix = randomUUID();
  const projectName = `CI Project ${suffix}`;
  const taskTitle = `CI Task ${suffix}`;

  let projectId;
  let taskId;

  try {
    await t.test('database readiness', async () => {
      const response = await api.get('/readyz').expect(200);

      assert.equal(response.body.status, 'ready');
      assert.equal(response.body.checks.database, 'up');
    });

    await t.test('create and retrieve project', async () => {
      const response = await api.post('/api/projects')
        .send({
          name: projectName,
          description: 'Automated integration test'
        })
        .expect(201);

      projectId = response.body.data.id;

      assert.ok(Number.isInteger(projectId));

      const result = await api
        .get(`/api/projects/${projectId}`)
        .expect(200);

      assert.equal(result.body.data.name, projectName);
    });

    await t.test('reject duplicate project', async () => {
      await api.post('/api/projects')
        .send({ name: projectName })
        .expect(409);
    });

    await t.test('update project', async () => {
      const response = await api
        .patch(`/api/projects/${projectId}`)
        .send({ description: 'Updated by CI' })
        .expect(200);

      assert.equal(
        response.body.data.description,
        'Updated by CI'
      );
    });

    await t.test('create and retrieve task', async () => {
      const response = await api.post('/api/tasks')
        .send({
          projectId,
          title: taskTitle,
          priority: 'High',
          status: 'To Do'
        })
        .expect(201);

      taskId = response.body.data.id;

      assert.ok(Number.isInteger(taskId));

      const result = await api
        .get(`/api/tasks/${taskId}`)
        .expect(200);

      assert.equal(result.body.data.title, taskTitle);
      assert.equal(result.body.data.projectId, projectId);
    });

    await t.test('update task status', async () => {
      const response = await api
        .patch(`/api/tasks/${taskId}`)
        .send({ status: 'In Progress' })
        .expect(200);

      assert.equal(
        response.body.data.status,
        'In Progress'
      );
    });

    await t.test('search, filter and paginate tasks', async () => {
      const response = await api.get('/api/tasks')
        .query({
          projectId,
          search: suffix,
          status: 'In Progress',
          priority: 'High',
          page: 1,
          limit: 1
        })
        .expect(200);

      assert.equal(response.body.pagination.total, 1);
      assert.equal(response.body.data.length, 1);
      assert.equal(response.body.data[0].id, taskId);
    });

    await t.test('prevent deletion of non-empty project', async () => {
      await api.delete(`/api/projects/${projectId}`)
        .expect(409);
    });

    await t.test('restrict administrative database access', async () => {
      await assert.rejects(
        pool.query(
          'SELECT * FROM migration_meta.schema_migrations'
        ),
        { code: '42501' }
      );
    });

    await t.test('delete task and verify removal', async () => {
      await api.delete(`/api/tasks/${taskId}`)
        .expect(204);

      await api.get(`/api/tasks/${taskId}`)
        .expect(404);

      taskId = undefined;
    });

    await t.test('delete project and verify removal', async () => {
      await api.delete(`/api/projects/${projectId}`)
        .expect(204);

      await api.get(`/api/projects/${projectId}`)
        .expect(404);

      projectId = undefined;
    });

  } finally {
    try {
      if (taskId !== undefined) {
        await pool.query(
          'DELETE FROM public.tasks WHERE id = $1',
          [taskId]
        );
      }

      if (projectId !== undefined) {
        await pool.query(
          'DELETE FROM public.projects WHERE id = $1',
          [projectId]
        );
      }
    } finally {
      await pool.end();
    }
  }
});
