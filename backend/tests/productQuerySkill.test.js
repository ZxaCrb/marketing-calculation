import assert from 'node:assert/strict';
import test from 'node:test';
import { productQueryCapability } from '../src/capabilities/productQuery/index.js';

test('product_query capability returns local database query artifacts', async () => {
  const result = await productQueryCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: { can_view_all_departments: true }
    },
    message: '\u67e5\u8be2\u52c7\u95ef500ml\u7684\u5f00\u7968\u4ef7',
    searchProductsFn: async ({ keyword, activePermission, limit }) => {
      assert.equal(keyword, '\u52c7\u95ef500ml');
      assert.equal(activePermission.can_view_all_departments, true);
      assert.equal(limit, 8);
      return [
        {
          product_name: '\u52c7\u95ef500ml',
          invoice_price: 100
        }
      ];
    }
  });

  assert.equal(result.status, 'answered');
  assert.equal(result.artifacts[0].type, 'product_data_result');
  assert.equal(result.artifacts[0].metadata.source, 'database');
  assert.equal(result.artifacts[0].result.rows.length, 1);
});

test('product_query strips requested data fields from product keyword', async () => {
  const result = await productQueryCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: { can_view_all_departments: true }
    },
    message:
      '\u67e5\u4e00\u4e0b\u52c7\u95ef500ml\u7684\u9500\u552e\u5927\u533a\u3001\u4e1a\u52a1\u90e8\u3001\u6bdb\u5229\u3001\u7ea2\u5305\u3001Z/S/W',
    searchProductsFn: async ({ keyword }) => {
      assert.equal(keyword, '\u52c7\u95ef500ml');
      return [
        {
          '\u9500\u552e\u5927\u533a': '\u897f\u5b89\u5927\u533a',
          '\u4e1a\u52a1\u90e8': '\u57ce\u5317\u4e1a\u52a1\u90e8',
          '\u6bdb\u5229': 10
        }
      ];
    }
  });

  assert.equal(result.status, 'answered');
  assert.equal(result.artifacts[0].payload.keyword, '\u52c7\u95ef500ml');
});

test('product_query strips max investment aliases from product keyword', async () => {
  const result = await productQueryCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: { can_view_all_departments: true }
    },
    message: '\u81ea\u7136\u4e4b\u9009500*12\u542c \u6700\u5927\u53ef\u6295\u5165\u662f\u591a\u5c11',
    searchProductsFn: async ({ keyword }) => {
      assert.equal(keyword, '\u81ea\u7136\u4e4b\u9009500*12\u542c');
      return [
        {
          '\u4ea7\u54c1\u7b80\u79f0': '\u81ea\u7136\u4e4b\u9009500*12\u542c',
          '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528': 12.3
        }
      ];
    }
  });

  assert.equal(result.status, 'answered');
  assert.equal(result.artifacts[0].payload.keyword, '\u81ea\u7136\u4e4b\u9009500*12\u542c');
});

test('product_query assistant reply prioritizes requested max investment field', async () => {
  const result = await productQueryCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: { can_view_all_departments: true }
    },
    message: '\u539f\u6c41\u9ea6500*12\u542c-\u6709\u595625% \u6700\u5927\u53ef\u6295\u5165\u662f\u591a\u5c11',
    searchProductsFn: async ({ keyword }) => {
      assert.equal(keyword, '\u539f\u6c41\u9ea6500*12\u542c-\u6709\u595625%');
      return [
        {
          S: '1.63',
          W: '1.47',
          Z: '10.31',
          '\u6bdb\u5229': '15.21',
          '\u76f4\u6298': '2',
          '\u7ea2\u5305': '0',
          '\u8f6c\u6362': '166.67',
          '6\u4f4d\u7801': 'XHPRLQ',
          '\u4e1a\u52a1\u90e8': '\u9547\u5b89\u4e1a\u52a1\u90e8',
          '\u4e8b\u540e\u6298': '2',
          '\u5f00\u7968\u4ef7': '32',
          '\u4ea7\u54c1\u540d\u79f0': '\u96ea\u82b1\u539f\u6c41\u9ea69\u5ea6500ml\u542c6*2\u5851\u819c\u516d\u8fde\u5305\u7eb8\u7bb1\uff0825%\u5956\u7387\uff09',
          '\u4ea7\u54c1\u7b80\u79f0': '\u539f\u6c41\u9ea6500*12\u542c-\u6709\u595625%',
          '\u9500\u552e\u5927\u533a': '\u6e2d\u5357\u5927\u533a',
          '\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528': '1.75'
        }
      ];
    }
  });

  assert.equal(result.status, 'answered');
  assert.match(result.assistantReply, /\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528: 1\.75/);
  assert.doesNotMatch(result.assistantReply, /S: 1\.63/);
  assert.doesNotMatch(result.assistantReply, /W: 1\.47/);
  assert.doesNotMatch(result.assistantReply, /Z: 10\.31/);
  assert.doesNotMatch(result.assistantReply, /\u4ea7\u54c1\u540d\u79f0/);
  assert.doesNotMatch(result.assistantReply, /\u4ea7\u54c1\u7b80\u79f0/);
  assert.doesNotMatch(result.assistantReply, /6\u4f4d\u7801/);
  assert.equal(result.artifacts[0].payload.requestedFields.includes('\u53ef\u6700\u5927\u6295\u5165\u8d39\u7528'), true);
});

test('product_query reports missing requested field without filling with unrelated fields', async () => {
  const result = await productQueryCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: { can_view_all_departments: true }
    },
    message: '\u539f\u6c41\u9ea6500*12\u542c-\u6709\u595625% \u7ea2\u5305\u662f\u591a\u5c11',
    searchProductsFn: async () => [
      {
        '\u4ea7\u54c1\u7b80\u79f0': '\u539f\u6c41\u9ea6500*12\u542c-\u6709\u595625%',
        '\u5f00\u7968\u4ef7': '32',
        '\u6bdb\u5229': '15.21'
      }
    ]
  });

  assert.equal(result.status, 'answered');
  assert.match(result.assistantReply, /\u7ea2\u5305: \u672a\u7ef4\u62a4/);
  assert.doesNotMatch(result.assistantReply, /\u5f00\u7968\u4ef7/);
  assert.doesNotMatch(result.assistantReply, /\u6bdb\u5229/);
});
