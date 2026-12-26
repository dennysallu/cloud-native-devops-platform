import test from 'node:test';
import assert from 'node:assert/strict';

import { loadConfig } from '../../src/config/env.js';

const validEnvironment = {
  NODE_ENV: 'test',
  DB_PASSWORD: 'unit-test-placeholder'
};

test('configuration loads with valid environment values', () => {
  const config = loadConfig(validEnvironment);

  assert.equal(config.NODE_ENV, 'test');
  assert.equal(config.PORT, 3000);
  assert.equal(config.DB_PORT, 5432);
  assert.equal(config.DB_NAME, 'taskflow');
  assert.equal(config.DB_USER, 'taskflow');
  assert.equal(config.DB_SSL, false);
});

test('configuration accepts custom port values', () => {
  const config = loadConfig({
    ...validEnvironment,
    PORT: '4000',
    DB_PORT: '5433'
  });

  assert.equal(config.PORT, 4000);
  assert.equal(config.DB_PORT, 5433);
});

test('configuration enables database SSL when requested', () => {
  const config = loadConfig({
    ...validEnvironment,
    DB_SSL: 'true'
  });

  assert.equal(config.DB_SSL, true);
});

test('configuration rejects a missing database password', () => {
  assert.throws(
    () => loadConfig({ NODE_ENV: 'test' }),
    /DB_PASSWORD/
  );
});

test('configuration rejects an invalid application port', () => {
  assert.throws(
    () => loadConfig({
      ...validEnvironment,
      PORT: '70000'
    }),
    /PORT/
  );
});

test('configuration rejects an invalid environment', () => {
  assert.throws(
    () => loadConfig({
      ...validEnvironment,
      NODE_ENV: 'invalid'
    }),
    /NODE_ENV/
  );
});

test('configuration rejects an invalid SSL value', () => {
  assert.throws(
    () => loadConfig({
      ...validEnvironment,
      DB_SSL: 'invalid'
    }),
    /DB_SSL/
  );
});

test('configuration is immutable', () => {
  const config = loadConfig(validEnvironment);

  assert.equal(Object.isFrozen(config), true);
});
