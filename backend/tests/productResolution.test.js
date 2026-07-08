import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getCalculationProductNamesForForm,
  normalizeProductKeywordForLookup
} from '../src/db/productRepository.js';

test('normalizes compact package count and near percentage for product lookup', () => {
  assert.equal(
    normalizeProductKeywordForLookup('\u52c7\u95ef50012\u74f6-\u6709\u595641.6%'),
    '\u52c7\u95ef500*12\u74f6-\u6709\u595641.67%'
  );
  assert.equal(
    normalizeProductKeywordForLookup('\u539f\u6c41\u9ea650012\u74f6-\u6709\u595640%'),
    '\u539f\u6c41\u9ea6500*12\u74f6-\u6709\u595640%'
  );
});

test('keeps product-specific fixed investment rows for product resolution', () => {
  assert.deepEqual(
    getCalculationProductNamesForForm({
      records: [
        {
          productName: '\u6e05\u723d50012\u74f6-\u6709\u59565%',
          type: '\u56fa\u5b9a\u6295\u5165\u4e2d\u7684\u4e3b\u552e\u5356\u4ea7\u54c1',
          quantity: 10,
          price: 200
        },
        {
          productName: '\u56fa\u5b9a\u6295\u5165',
          type: '\u56fa\u5b9a\u6295\u5165\u4e2d\u7684\u4e3b\u552e\u5356\u4ea7\u54c1',
          price: 200
        }
      ]
    }),
    ['\u6e05\u723d50012\u74f6-\u6709\u59565%']
  );
});
