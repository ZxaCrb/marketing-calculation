import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('creates express app without route wiring errors', () => {
  const app = createApp();
  assert.equal(typeof app, 'function');
});
