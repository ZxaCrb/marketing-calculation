import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMarketingScenario } from '../src/calculations/marketingCalculator.js';

test('per KL metrics use raw KL total before display rounding', () => {
  const result = calculateMarketingScenario({
    formData: {
      records: [
        {
          productName: '\u6d4b\u8bd5\u4ea7\u54c1',
          type: '\u4e3b\u552e\u5356\u4ea7\u54c1',
          quantity: 1,
          unit: '\u4ef6',
          groupId: 'group_1'
        }
      ]
    },
    calculationData: {
      results: [
        {
          product_name: '\u6d4b\u8bd5\u4ea7\u54c1',
          matches: [
            {
              '\u4ea7\u54c1\u7b80\u79f0': '\u6d4b\u8bd5\u4ea7\u54c1',
              '\u4ea7\u54c1\u540d\u79f0': '\u6d4b\u8bd5\u4ea7\u54c1',
              '6\u4f4d\u7801': 'TEST01',
              '\u4e1a\u52a1\u90e8': '\u6d4b\u8bd5\u4e1a\u52a1\u90e8',
              '\u5f00\u7968\u4ef7': '1.13',
              Z: '0',
              S: '0',
              W: '0',
              '\u76f4\u6298': '0',
              '\u4e8b\u540e\u6298': '0',
              '\u5956\u76d6\u8d39': '0',
              '\u626b\u7801\u8d39': '0',
              '\u56fa\u5b9a\u8d39\u7528': '0',
              '\u5305\u88c5\u7269\u6536\u652f': '0',
              '\u8d60\u9152\u4ef7\u683c': '0',
              '\u8f6c\u6362': '3'
            }
          ]
        }
      ]
    }
  });

  const group = result.groups[0];
  assert.equal(group.totals.quantityKl, 0.33);
  assert.equal(group.totals.grossProfit, 1);
  assert.equal(group.perKl.grossProfit, 3);
});
