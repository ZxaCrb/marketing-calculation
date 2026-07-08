import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateMarketingScenario } from '../src/calculations/marketingCalculator.js';
import { applySelectedProductNamesToForm } from '../src/services/calculationDataService.js';

const rawName = '\u6e05\u723d50012\u74f6-\u6709\u595650%';
const shortName = '\u6e05\u723d500*12\u74f6-\u6709\u595650%';
const selectedCandidate = {
  product_code: 'XHPQJF',
  product_name: '\u96ea\u82b1\u6e05\u723d8\u5ea6500ml\u7eff\u74f61*12\u7eb8\u7bb1\u6709\u5956\u7bb1\uff0850%\u5956\u7387\uff09',
  short_name: shortName,
  business_department: '\u5bcc\u5e73\u4e1a\u52a1\u90e8',
  sales_area: '\u6e2d\u5357\u5927\u533a'
};

function productRow(name, fullName) {
  return {
    '\u4ea7\u54c1\u7b80\u79f0': name,
    '\u4ea7\u54c1\u540d\u79f0': fullName,
    '6\u4f4d\u7801': 'XHPQJF',
    '\u4e1a\u52a1\u90e8': '\u5bcc\u5e73\u4e1a\u52a1\u90e8',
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
    '\u8f6c\u6362': '180'
  };
}

test('auto-confirmed product uses the database short name and preserves raw input', () => {
  const result = applySelectedProductNamesToForm(
    {
      records: [
        { productName: rawName, quantity: 10, groupId: 'group_1' },
        { productName: rawName, quantity: 2, groupId: 'group_1' }
      ]
    },
    [
      {
        raw_name: rawName,
        status: 'auto_confirmed',
        selected_candidate: selectedCandidate,
        candidates: [selectedCandidate]
      }
    ]
  );

  assert.deepEqual(result.records.map((record) => record.productName), [shortName, shortName]);
  assert.deepEqual(result.records.map((record) => record.rawProductName), [rawName, rawName]);
  assert.equal(result.productResolutions[0].selected_candidate.short_name, shortName);
});

test('calculator never silently uses the first row when exact lookup is not unique', () => {
  const wrong = productRow(
    '\u6e05\u723d500*12\u74f6-\u6709\u595616.7%',
    '\u96ea\u82b1\u6e05\u723d8\u5ea6500ml\u7eff\u74f61*12\u7eb8\u7bb1\u6709\u5956\u7bb1\uff0816.7%\u5956\u7387\uff09'
  );
  const correct = productRow(shortName, selectedCandidate.product_name);
  const result = calculateMarketingScenario({
    formData: {
      records: [
        {
          productName: shortName,
          type: '\u642d\u8d60\u4e2d\u7684\u4e3b\u552e\u5356\u4ea7\u54c1',
          quantity: 10,
          unit: '\u4ef6',
          groupId: 'group_1'
        }
      ]
    },
    calculationData: { results: [{ product_name: shortName, matches: [wrong, correct] }] }
  });

  assert.equal(result.groups[0].lines.length, 0);
  assert.match(result.warnings.join('\n'), /\u7cbe\u786e\u53d6\u6570\u7ed3\u679c.*2/);
});

test('calculator uses one exact row for normal and gift quantities', () => {
  const correct = productRow(shortName, selectedCandidate.product_name);
  const records = [
    {
      productName: shortName,
      type: '\u642d\u8d60\u4e2d\u7684\u4e3b\u552e\u5356\u4ea7\u54c1',
      quantity: 10,
      unit: '\u4ef6',
      groupId: 'group_1'
    },
    {
      productName: shortName,
      type: '\u642d\u8d60\u4e2d\u7684\u8d60\u54c1\u4ea7\u54c1',
      quantity: 2,
      unit: '\u4ef6',
      groupId: 'group_1'
    }
  ];
  const result = calculateMarketingScenario({
    formData: { records },
    calculationData: { results: [{ product_name: shortName, matches: [correct] }] }
  });

  assert.deepEqual(result.groups[0].lines.map((line) => line.shortName), [shortName, shortName]);
  assert.deepEqual(result.groups[0].lines.map((line) => line.quantityCases), [10, 2]);
});
