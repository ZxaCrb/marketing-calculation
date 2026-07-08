import assert from 'node:assert/strict';
import test from 'node:test';
import { hasPendingProductResolution } from '../src/services/calculationDataService.js';

test('ambiguous and missing product resolutions require confirmation', () => {
  assert.equal(
    hasPendingProductResolution({
      product_resolutions: [
        { status: 'auto_confirmed' },
        { status: 'confirmed' }
      ]
    }),
    false
  );

  assert.equal(
    hasPendingProductResolution({
      product_resolutions: [{ status: 'needs_confirmation' }]
    }),
    true
  );

  assert.equal(
    hasPendingProductResolution({
      product_resolutions: [{ status: 'missing' }]
    }),
    true
  );
});
