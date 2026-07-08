import assert from 'node:assert/strict';
import test from 'node:test';
import { getSkill, listSkills } from '../src/capabilities/registry.js';

test('registers supported skills only', () => {
  const skillCodes = listSkills().map((skill) => skill.code);
  assert.deepEqual(skillCodes.sort(), ['general_chat', 'marketing_calculation', 'policy_qa', 'product_query']);
});

test('rejects unknown skill codes', () => {
  assert.equal(getSkill('general_chat').code, 'general_chat');
  assert.equal(getSkill('policy_qa').code, 'policy_qa');
  assert.equal(getSkill('product_query').code, 'product_query');
  assert.throws(() => getSkill('unknown_skill'), /Unknown skill/);
});
