import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeSuggestionQuery } from '../src/routes/productRoutes.js';

test('keeps POST product suggestion text unchanged apart from surrounding whitespace', () => {
  assert.equal(
    normalizeSuggestionQuery({ body: { query: '  清爽500  ' }, query: {} }),
    '清爽500'
  );
});

test('supports query-string fallback without serializing quotes into the keyword', () => {
  assert.equal(
    normalizeSuggestionQuery({ body: {}, query: { q: '雪花清爽' } }),
    '雪花清爽'
  );
});
