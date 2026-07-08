import assert from 'node:assert/strict';
import test from 'node:test';
import { extractAgentContent, extractAgentInteractive } from '../src/agents/agentClient.js';

test('extracts content from standard chat completion response', () => {
  const content = extractAgentContent({
    choices: [
      {
        message: {
          role: 'assistant',
          content: '标准回答'
        }
      }
    ]
  });

  assert.equal(content, '标准回答');
});

test('extracts content from FastGPT responseData answer', () => {
  const content = extractAgentContent({
    responseData: [
      {
        moduleName: 'Dataset Search',
        moduleType: 'datasetSearchNode'
      },
      {
        moduleName: 'AI 对话',
        moduleType: 'chatNode',
        answer: '政策问答结果'
      }
    ],
    choices: [
      {
        message: {
          role: 'assistant',
          content: ''
        }
      }
    ]
  });

  assert.equal(content, '政策问答结果');
});

test('extracts content from FastGPT pluginOutput result', () => {
  const content = extractAgentContent({
    responseData: [
      {
        moduleName: '插件输出',
        moduleType: 'pluginOutput',
        pluginOutput: {
          result: '插件输出结果'
        }
      }
    ]
  });

  assert.equal(content, '插件输出结果');
});

test('extracts content from plain text response wrapper', () => {
  const content = extractAgentContent({
    raw: '知识库纯文本返回内容'
  });

  assert.equal(content, '知识库纯文本返回内容');
});

test('extracts FastGPT user selection interactive payload', () => {
  const interactive = extractAgentInteractive({
    choices: [
      {
        message: {
          content: [
            {
              type: 'interactive',
              interactive: {
                type: 'userSelect',
                params: {
                  description: '请选择',
                  userSelectOptions: [
                    { key: 'option1', value: 'Confirm' },
                    { key: 'option2', value: 'Cancel' }
                  ]
                }
              }
            }
          ]
        }
      }
    ]
  });

  assert.equal(interactive.type, 'userSelect');
  assert.equal(interactive.params.userSelectOptions[0].value, 'Confirm');
});

test('extracts FastGPT form input interactive payload', () => {
  const interactive = extractAgentInteractive({
    choices: [
      {
        message: {
          content: [
            {
              interactive: {
                type: 'userInput',
                params: {
                  description: '请填写',
                  inputForm: [
                    {
                      type: 'numberInput',
                      key: '数量',
                      label: '数量',
                      valueType: 'number',
                      required: true
                    }
                  ]
                }
              }
            }
          ]
        }
      }
    ]
  });

  assert.equal(interactive.type, 'userInput');
  assert.equal(interactive.params.inputForm[0].key, '数量');
});
