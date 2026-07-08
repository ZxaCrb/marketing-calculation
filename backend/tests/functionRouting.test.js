import assert from 'node:assert/strict';
import test from 'node:test';
import { inferFunctionCode } from '../src/functions/functionRouter.js';
import { getFunctionTemplate, listFunctionTemplates } from '../src/functions/functionTemplates.js';

test('routes marketing calculation messages to marketing_calculation', () => {
  assert.equal(inferFunctionCode('\u7ea2\u82b1330*24\u74f6 10\u4ef6\uff0c\u540c\u65f6\u642d\u8d60 \u8d85\u52c7280*24\u74f6 3\u4ef6'), 'marketing_calculation');
  assert.equal(inferFunctionCode('\u8fd9\u4e2a\u65b9\u6848 ROI \u600e\u4e48\u6d4b\u7b97'), 'marketing_calculation');
});

test('routes product query messages to product_query', () => {
  assert.equal(inferFunctionCode('\u67e5\u8be2 \u52c7\u95ef500ml \u7684\u5f00\u7968\u4ef7'), 'product_query');
  assert.equal(inferFunctionCode('\u67e5\u4e00\u4e0b\u8fd9\u4e2a\u4ea7\u54c1\u6210\u672c'), 'product_query');
  assert.equal(inferFunctionCode('\u67e5\u4e00\u4e0b\u52c7\u95ef500ml\u7684\u9500\u552e\u5927\u533a\u548c\u4e1a\u52a1\u90e8'), 'product_query');
  assert.equal(inferFunctionCode('\u7eaf\u751f\u7684\u6bdb\u5229\u3001\u7ea2\u5305\u3001\u626b\u7801\u8d39\u662f\u591a\u5c11'), 'product_query');
  assert.equal(inferFunctionCode('\u52c7\u95ef500ml\u7684 Z/S/W \u662f\u591a\u5c11'), 'product_query');
  assert.equal(inferFunctionCode('\u52c7\u95ef500ml\u7684 Z \u662f\u591a\u5c11'), 'product_query');
  assert.equal(inferFunctionCode('\u81ea\u7136\u4e4b\u9009500*12\u542c\u7684\u6700\u5927\u53ef\u6295\u5165\u7a7a\u95f4'), 'product_query');
});

test('routes Snow Beer business questions to policy_qa', () => {
  assert.equal(inferFunctionCode('\u96ea\u82b1\u5564\u9152\u6e20\u9053\u653f\u7b56\u600e\u4e48\u7406\u89e3'), 'policy_qa');
  assert.equal(inferFunctionCode('\u7ec8\u7aef\u6d3b\u52a8\u8d39\u7528\u6838\u9500\u8981\u6c42'), 'policy_qa');
  assert.equal(inferFunctionCode('\u67e5\u4e00\u4e0b\u96ea\u82b1\u6e20\u9053\u653f\u7b56'), 'policy_qa');
});

test('routes normal chat to general_chat', () => {
  assert.equal(inferFunctionCode('\u4f60\u597d\uff0c\u4eca\u5929\u80fd\u5e2e\u6211\u505a\u4ec0\u4e48'), 'general_chat');
  assert.equal(inferFunctionCode('\u4ecb\u7ecd\u4e00\u4e0b\u5149\u523b\u673a'), 'general_chat');
  assert.equal(inferFunctionCode(''), 'general_chat');
});

test('exposes product_query as a skill-backed function', () => {
  const functionCodes = listFunctionTemplates().map((item) => item.function_code);
  assert.deepEqual(functionCodes.includes('product_query'), true);
  assert.equal(getFunctionTemplate('product_query').function_code, 'product_query');
});

test('function templates are backed by registered skills', () => {
  const templates = listFunctionTemplates();
  assert.deepEqual(
    templates.map((item) => item.function_code).sort(),
    ['general_chat', 'marketing_calculation', 'policy_qa', 'product_query']
  );

  const calculationTemplate = getFunctionTemplate('marketing_calculation');
  assert.equal(calculationTemplate.function_code, 'marketing_calculation');
  assert.equal(calculationTemplate.function_name, '\u8425\u9500\u6d4b\u7b97');
  assert.deepEqual(Array.isArray(calculationTemplate.form_shape.items), true);
  assert.deepEqual(Array.isArray(calculationTemplate.required_rules), true);
});
