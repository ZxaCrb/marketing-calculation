import assert from 'node:assert/strict';
import test from 'node:test';
import { routeIntent } from '../src/capabilities/intentRouter/index.js';

test('intent router falls back to catalog keyword routing when semantic router is unavailable', async () => {
  const decision = await routeIntent({
    session: {
      id: 'test-session',
      username: 'tester'
    },
    message: '\u52c7\u95ef500ml 10\u4ef6\uff0c\u642d\u8d60\u7eaf\u751f3\u4ef6',
    callAgentFn: async () => {
      throw new Error('semantic router disabled in test');
    }
  });

  assert.equal(decision.targetCapability, 'marketing_calculation');
  assert.equal(decision.source, 'keyword_fallback');
  assert.equal(decision.shouldCallCapability, true);
});

test('intent router accepts structured semantic decisions', async () => {
  const decision = await routeIntent({
    session: {
      id: 'test-session',
      username: 'tester'
    },
    message: '\u67e5\u4e00\u4e0b\u5f00\u7968\u4ef7',
    callAgentFn: async () => ({
      content: JSON.stringify({
        target_capability: 'product_query',
        should_call_capability: true,
        confidence: 0.92,
        reason: '\u7528\u6237\u8981\u67e5\u4ea7\u54c1\u4ef7\u683c',
        clarifying_question: ''
      })
    })
  });

  assert.equal(decision.targetCapability, 'product_query');
  assert.equal(decision.source, 'semantic');
  assert.equal(decision.confidence, 0.92);
});
