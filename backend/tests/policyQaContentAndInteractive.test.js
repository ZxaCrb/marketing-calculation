import assert from 'node:assert/strict';
import test from 'node:test';
import { policyQaCapability } from '../src/capabilities/policyQa/index.js';

test('policy_qa shows generated answer when FastGPT also returns interactive feedback prompt', async () => {
  const knowledgeContent =
    '\u6838\u9500\u4e00\u5b9a\u8981\u4ed4\u7ec6\u70b9\u4eb2\u2764 \u5173\u4e8e\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56\uff0c\u901a\u5e38\u662f\u6307\u5728\u7279\u5b9a\u7684\u65f6\u95f4\u6bb5\u5185\uff0c\u4e3a\u4e86\u4fc3\u8fdb\u9500\u552e\u6216\u6e05\u7406\u5e93\u5b58\uff0c\u516c\u53f8\u4f1a\u63a8\u51fa\u7684\u4e00\u79cd\u4fc3\u9500\u6d3b\u52a8\u3002';
  const answer = `根据“${knowledgeContent}”案例，我给出回答：阶段性买赠政策通常用于特定时间段内促进销售或清理库存。`;

  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null
    },
    message: '\u4ecb\u7ecd\u4e00\u4e0b\u9636\u6bb5\u6027\u4e70\u8d60\u76f8\u5173\u653f\u7b56',
    callAgentFn: async (agentName) => {
      if (agentName === 'policyQa') {
        return {
          content: knowledgeContent,
          interactive: {
            type: 'userSelect',
            params: {
              description: '\u4ee5\u4e0a\u56de\u7b54\u60a8\u662f\u5426\u6ee1\u610f\uff1f',
              userSelectOptions: [
                { key: 'option1', value: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e' },
                { key: 'option2', value: '\u4e0d\u6ee1\u610f\uff0c\u8bf7\u91cd\u65b0\u63cf\u8ff0\u60a8\u7684\u95ee\u9898' }
              ]
            }
          },
          raw: {
            newVariables: {
              str1: '\u6838\u9500\u7ba1\u7406'
            }
          }
        };
      }
      return {
        content: answer,
        raw: {}
      };
    }
  });

  assert.equal(result.status, 'answered');
  assert.equal(result.assistantReply, answer);
  assert.equal(result.artifacts[0].type, 'policy_qa_result');
  assert.equal(result.artifacts[0].result.knowledgeContent, knowledgeContent);
  assert.equal(result.artifacts[1].type, 'fastgpt_interactive');
  assert.equal(result.artifacts[1].payload.interactive.params.description, '\u4ee5\u4e0a\u56de\u7b54\u60a8\u662f\u5426\u6ee1\u610f\uff1f');
  assert.equal(result.artifacts[1].payload.nonBlocking, true);
  assert.equal(result.artifacts[1].metadata.nonBlocking, true);
});

test('policy_qa card returns FastGPT content directly while preserving feedback and category', async () => {
  const knowledgeContent =
    '核销管理直接回答。[🍻秦小皇意见反馈🎤](https://app.rwork.crc.com.cn/share/base/form/shrk9qakZcu4kj9dxmHkbcrIwXe)';
  const capturedAgentNames = [];

  const result = await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: null,
      messages: []
    },
    message: '叽里咕噜',
    capabilityContext: {
      entrySource: 'composer_card'
    },
    callAgentFn: async (agentName) => {
      capturedAgentNames.push(agentName);
      return {
        content: knowledgeContent,
        interactive: {
          type: 'userSelect',
          params: {
            description: '以上回答您是否满意？',
            userSelectOptions: [
              { key: 'option1', value: '是的，很完美' },
              { key: 'option2', value: '不满意，请重新描述您的问题' }
            ]
          }
        },
        raw: {
          newVariables: {
            str1: '核销管理'
          }
        }
      };
    }
  });

  assert.deepEqual(capturedAgentNames, ['policyQaCard']);
  assert.equal(result.status, 'answered');
  assert.equal(result.assistantReply, knowledgeContent);
  assert.equal(result.artifacts[0].payload.policyCategory, '核销管理');
  assert.equal(result.artifacts[0].metadata.policyCategory, '核销管理');
  assert.equal(result.artifacts[1].type, 'fastgpt_interactive');
  assert.equal(result.artifacts[1].payload.policyCategory, '核销管理');
});

test('policy_qa card starts a fresh chat after feedback and carries only the selected category', async () => {
  let capturedOptions;

  const result = await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: 'region-a',
      messages: [
        {
          role: 'assistant',
          content: '意见反馈链接',
          metadata: {
            artifacts: [
              {
                type: 'policy_qa_result',
                payload: {
                  entrySource: 'composer_card',
                  policyCategory: '核销管理'
                },
                metadata: {
                  source: 'policy_qa_api',
                  entrySource: 'composer_card',
                  policyCategory: '核销管理'
                },
                result: {
                  raw: {
                    newVariables: {
                      num: 3,
                      str: 'previous question',
                      str1: '核销管理',
                      nxPMkSDv: '0'
                    },
                    responseData: [
                      {
                        moduleName: 'AI回答评价4',
                        moduleType: 'userSelect',
                        userSelectResult: '不满意，请重新描述您的问题'
                      }
                    ]
                  }
                }
              }
            ]
          }
        },
        {
          id: 88,
          role: 'user',
          content: '第二个问题'
        }
      ]
    },
    message: '第二个问题',
    capabilityContext: {
      entrySource: 'composer_card'
    },
    callAgentFn: async (agentName, options) => {
      assert.equal(agentName, 'policyQaCard');
      capturedOptions = options;
      return {
        content: '第二个问题的直接回答',
        raw: {
          newVariables: {
            str1: '核销管理'
          }
        }
      };
    }
  });

  assert.equal(capturedOptions.chatId, 'policy-qa-card-card-session-turn-88');
  assert.deepEqual(capturedOptions.variables, {
    str1: '核销管理',
    active_permission: 'region-a'
  });
  assert.equal(result.assistantReply, '第二个问题的直接回答');
});

test('policy_qa card silently restores the selected category instead of showing it again', async () => {
  const calls = [];
  const selectedCategory = '立项申请';

  const result = await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: null,
      messages: [
        {
          role: 'assistant',
          metadata: {
            artifacts: [
              {
                type: 'policy_qa_result',
                payload: {
                  entrySource: 'composer_card',
                  policyCategory: selectedCategory
                },
                metadata: {
                  source: 'policy_qa_api',
                  entrySource: 'composer_card',
                  policyCategory: selectedCategory
                },
                result: {
                  raw: {
                    newVariables: {
                      str1: selectedCategory
                    },
                    responseData: [
                      {
                        moduleName: 'AI回答评价4',
                        moduleType: 'userSelect',
                        userSelectResult: '是的，很完美'
                      }
                    ]
                  }
                }
              }
            ]
          }
        },
        {
          id: 131,
          role: 'user',
          content: '还有其他立项需要知道的内容么'
        }
      ]
    },
    message: '还有其他立项需要知道的内容么',
    capabilityContext: {
      entrySource: 'composer_card'
    },
    callAgentFn: async (agentName, options) => {
      assert.equal(agentName, 'policyQaCard');
      calls.push({
        chatId: options.chatId,
        message: options.messages[0].content
      });

      if (calls.length === 1) {
        return {
          content: '',
          interactive: {
            type: 'userSelect',
            params: {
              description: '请选择问题分类',
              userSelectOptions: [
                { key: 'project', value: selectedCategory },
                { key: 'system', value: '系统操作' }
              ]
            }
          },
          raw: {
            newVariables: {
              str1: selectedCategory
            }
          }
        };
      }

      if (calls.length === 2) {
        return {
          content: '已选择立项申请',
          raw: {
            newVariables: {
              str1: selectedCategory
            }
          }
        };
      }

      return {
        content: '立项还需要关注合同归档和审批时效。',
        raw: {
          newVariables: {
            str1: selectedCategory
          }
        }
      };
    }
  });

  assert.deepEqual(calls, [
    {
      chatId: 'policy-qa-card-card-session-turn-131',
      message: '还有其他立项需要知道的内容么'
    },
    {
      chatId: 'policy-qa-card-card-session-turn-131',
      message: selectedCategory
    },
    {
      chatId: 'policy-qa-card-card-session-turn-131',
      message: '还有其他立项需要知道的内容么'
    }
  ]);
  assert.equal(result.status, 'answered');
  assert.equal(result.assistantReply, '立项还需要关注合同归档和审批时效。');
  assert.equal(result.artifacts.some((artifact) => artifact.type === 'fastgpt_interactive'), false);
});

test('policy_qa starts a fresh FastGPT chat after non-blocking feedback when user asks a new question', async () => {
  let capturedOptions;

  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null,
      messages: [
        {
          id: 1,
          role: 'assistant',
          content: '\u653f\u7b56\u56de\u7b54',
          metadata: {
            artifacts: [
              {
                type: 'policy_qa_result',
                skillCode: 'policy_qa',
                metadata: {
                  source: 'policy_qa_api'
                },
                result: {
                  raw: {
                    newVariables: {
                      str1: '\u6838\u9500\u7ba1\u7406'
                    }
                  }
                }
              },
              {
                type: 'fastgpt_interactive',
                skillCode: 'policy_qa',
                payload: {
                  capabilityCode: 'policy_qa',
                  chatId: 'policy-qa-test-session',
                  interactive: {
                    type: 'userSelect',
                    params: {
                      description: '\u4ee5\u4e0a\u56de\u7b54\u60a8\u662f\u5426\u6ee1\u610f\uff1f',
                      userSelectOptions: [
                        { key: 'option1', value: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e' },
                        { key: 'option2', value: '\u4e0d\u6ee1\u610f\uff0c\u8bf7\u91cd\u65b0\u63cf\u8ff0\u60a8\u7684\u95ee\u9898' }
                      ]
                    }
                  }
                },
                metadata: {
                  source: 'policy_qa_api'
                }
              }
            ]
          }
        },
        {
          id: 88,
          role: 'user',
          content: '\u7ee7\u7eed\u95ee\u9636\u6bb5\u6027\u4e70\u8d60'
        }
      ]
    },
    message: '\u7ee7\u7eed\u95ee\u9636\u6bb5\u6027\u4e70\u8d60',
    callAgentFn: async (agentName, options) => {
      if (agentName === 'policyQa') {
        capturedOptions = options;
        return {
          content: '\u65b0\u4e00\u8f6e\u653f\u7b56\u77e5\u8bc6\u5e93\u5185\u5bb9',
          raw: {}
        };
      }
      return {
        content: '\u6839\u636e\u201c\u65b0\u4e00\u8f6e\u653f\u7b56\u77e5\u8bc6\u5e93\u5185\u5bb9\u201d\u6848\u4f8b\uff0c\u6211\u7ed9\u51fa\u56de\u7b54\uff1a\u65b0\u4e00\u8f6e\u653f\u7b56\u56de\u7b54',
        raw: {}
      };
    }
  });

  assert.equal(result.status, 'answered');
  assert.equal(capturedOptions.chatId, 'policy-qa-test-session-turn-88');
  assert.equal(capturedOptions.variables.str1, '\u6838\u9500\u7ba1\u7406');
});

test('policy_qa retries with a fresh chat when FastGPT consumes a new question as feedback', async () => {
  const capturedChatIds = [];

  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null,
      messages: [
        {
          id: 99,
          role: 'user',
          content: '\u4ecb\u7ecd\u4e00\u4e0b\u9636\u6bb5\u6027\u4e70\u8d60\u76f8\u5173\u653f\u7b56'
        }
      ]
    },
    message: '\u4ecb\u7ecd\u4e00\u4e0b\u9636\u6bb5\u6027\u4e70\u8d60\u76f8\u5173\u653f\u7b56',
    callAgentFn: async (agentName, options) => {
      if (agentName === 'general') {
        return {
          content: '\u6839\u636e\u201c\u6838\u9500\u4e00\u5b9a\u8981\u4ed4\u7ec6\u70b9\u4eb2\u2764 \u5173\u4e8e\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56...\u201d\u6848\u4f8b\uff0c\u6211\u7ed9\u51fa\u56de\u7b54\uff1a\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56\u9700\u6309\u77e5\u8bc6\u5e93\u5185\u5bb9\u8c28\u614e\u5904\u7406\u3002',
          raw: {}
        };
      }

      capturedChatIds.push(options.chatId);
      if (capturedChatIds.length === 1) {
        return {
          content: '',
          raw: {
            responseData: [
              {
                moduleName: 'AI\u56de\u7b54\u8bc4\u4ef74',
                moduleType: 'userSelect',
                userSelectResult: '\u4ecb\u7ecd\u4e00\u4e0b\u9636\u6bb5\u6027\u4e70\u8d60\u76f8\u5173\u653f\u7b56'
              }
            ]
          }
        };
      }

      return {
        content: '\u6838\u9500\u4e00\u5b9a\u8981\u4ed4\u7ec6\u70b9\u4eb2\u2764 \u5173\u4e8e\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56...',
        raw: {}
      };
    }
  });

  assert.equal(result.status, 'answered');
  assert.deepEqual(capturedChatIds, ['policy-qa-test-session', 'policy-qa-test-session-turn-99']);
  assert.match(result.assistantReply, /\u9636\u6bb5\u6027\u4e70\u8d60\u653f\u7b56/);
});

test('policy_qa records explicit FastGPT feedback without retrying', async () => {
  const capturedChatIds = [];

  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null,
      messages: [
        {
          id: 100,
          role: 'user',
          content: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e'
        }
      ]
    },
    message: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e',
    capabilityContext: {
      chatId: 'policy-qa-test-session'
    },
    callAgentFn: async (agentName, options) => {
      capturedChatIds.push(options.chatId);
      return {
        content: '',
        raw: {
          responseData: [
            {
              moduleName: 'AI\u56de\u7b54\u8bc4\u4ef74',
              moduleType: 'userSelect',
              userSelectResult: '\u662f\u7684\uff0c\u5f88\u5b8c\u7f8e'
            }
          ]
        }
      };
    }
  });

  assert.equal(result.status, 'answered');
  assert.deepEqual(capturedChatIds, ['policy-qa-test-session']);
  assert.equal(result.artifacts[0].result.code, 'FASTGPT_FEEDBACK_RECORDED');
});
