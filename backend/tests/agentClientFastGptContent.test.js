import assert from 'node:assert/strict';
import test from 'node:test';
import { extractAgentContent } from '../src/agents/agentClient.js';

test('extracts content from FastGPT text content array with following interactive block', () => {
  const content = extractAgentContent({
    choices: [
      {
        message: {
          role: 'assistant',
          content: [
            {
              type: 'text',
              text: {
                content: ''
              }
            },
            {
              type: 'text',
              text: {
                content: '\u6838\u9500\u4e00\u5b9a\u8981\u4ed4\u7ec6\u70b9\u4eb2\u2764 \u5173\u4e8e\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56'
              }
            },
            {
              type: 'interactive',
              interactive: {
                type: 'userSelect',
                params: {
                  description: '\u4ee5\u4e0a\u56de\u7b54\u60a8\u662f\u5426\u6ee1\u610f\uff1f',
                  userSelectOptions: [{ key: 'option1', value: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e' }]
                }
              }
            }
          ]
        }
      }
    ]
  });

  assert.equal(content, '\u6838\u9500\u4e00\u5b9a\u8981\u4ed4\u7ec6\u70b9\u4eb2\u2764 \u5173\u4e8e\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56');
});
