import assert from 'node:assert/strict';
import test from 'node:test';
import { policyQaCapability } from '../src/capabilities/policyQa/index.js';

test('policy_qa capability degrades to monitored artifact when API is unavailable', async () => {
  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null
    },
    message: '\u96ea\u82b1\u5564\u9152\u6e20\u9053\u653f\u7b56\u600e\u4e48\u7406\u89e3',
    callAgentFn: async () => {
      const error = new Error('ECONNRESET');
      error.statusCode = 502;
      throw error;
    }
  });

  assert.equal(result.status, 'unavailable');
  assert.match(result.assistantReply, /\u65e0\u6cd5\u8fde\u63a5\u653f\u7b56\u77e5\u8bc6\u5e93/);
  assert.match(result.assistantReply, /HTTP_502/);
  assert.match(result.assistantReply, /ECONNRESET/);
  assert.equal(result.artifacts[0].type, 'policy_qa_result');
  assert.equal(result.artifacts[0].metadata.unavailable, true);
});

test('policy_qa sends natural user question with FastGPT detail enabled', async () => {
  const capturedAgentNames = [];
  let capturedPolicyOptions;
  let capturedAnswerOptions;

  await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: 'region-a',
      messages: [
        {
          id: 42,
          role: 'user',
          content: '闆姳鍟ら厭娓犻亾鏀跨瓥鎬庝箞鐞嗚В'
        }
      ]
    },
    message: '雪花啤酒渠道政策怎么理解',
    callAgentFn: async (agentName, options) => {
      capturedAgentNames.push(agentName);
      if (agentName === 'policyQa') {
        capturedPolicyOptions = options;
        return {
          content: 'policy knowledge text',
          raw: {}
        };
      }
      capturedAnswerOptions = options;
      return {
        content: '根据“policy knowledge text”案例，我给出回答：policy answer',
        raw: {}
      };
    }
  });

  assert.deepEqual(capturedAgentNames, ['policyQa', 'general']);
  assert.equal(capturedPolicyOptions.chatId, 'policy-qa-test-session');
  assert.equal(capturedPolicyOptions.detail, true);
  assert.equal(capturedPolicyOptions.variables.active_permission, 'region-a');
  assert.deepEqual(capturedPolicyOptions.messages, [
    {
      role: 'user',
      content: '雪花啤酒渠道政策怎么理解'
    }
  ]);
  assert.equal(capturedAnswerOptions.chatId, 'policy-qa-answer-policy-qa-test-session');
  assert.match(capturedAnswerOptions.messages[1].content, /policy knowledge text/);
});

test('policy_qa returns FastGPT interactive artifact when user input is required', async () => {
  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null
    },
    message: '办理渠道政策',
    callAgentFn: async () => ({
      content: '',
      interactive: {
        type: 'userInput',
        params: {
          description: '请填写渠道信息',
          inputForm: [
            {
              type: 'input',
              key: '渠道名称',
              label: '渠道名称',
              required: true
            }
          ]
        }
      },
      raw: {}
    })
  });

  assert.equal(result.status, 'interactive_required');
  assert.equal(result.assistantReply, '请填写渠道信息');
  assert.equal(result.artifacts[0].type, 'fastgpt_interactive');
  assert.equal(result.artifacts[0].status, 'pending');
  assert.equal(result.artifacts[0].payload.chatId, 'policy-qa-test-session');
  assert.equal(result.artifacts[0].payload.interactive.type, 'userInput');
});

test('policy_qa reuses FastGPT chatId from capability context for interactive continuation', async () => {
  let capturedOptions;

  await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null,
      messages: [
        {
          id: 99,
          role: 'user',
          content: 'Confirm'
        }
      ]
    },
    message: 'Confirm',
    capabilityContext: {
      chatId: 'policy-qa-test-session-42'
    },
    callAgentFn: async (agentName, options) => {
      if (agentName === 'policyQa') {
        capturedOptions = options;
        return {
          content: 'continuation knowledge',
          raw: {}
        };
      }
      return {
        content: '根据“continuation knowledge”案例，我给出回答：continuation answer',
        raw: {}
      };
    }
  });

  assert.equal(capturedOptions.chatId, 'policy-qa-test-session-42');
});

test('policy_qa carries latest FastGPT variables across the same conversation', async () => {
  let capturedOptions;

  await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: 'region-a',
      messages: [
        {
          id: 1,
          role: 'assistant',
          content: '请选择政策类型',
          metadata: {
            artifacts: [
              {
                skillCode: 'policy_qa',
                metadata: {
                  source: 'policy_qa_api'
                },
                result: {
                  raw: {
                    newVariables: {
                      num: 2,
                      str: '阶段性买赠',
                      selected_knowledge_base: 'stage_gift'
                    }
                  }
                }
              }
            ]
          }
        }
      ]
    },
    message: '后续问题',
    callAgentFn: async (agentName, options) => {
      if (agentName === 'policyQa') {
        capturedOptions = options;
        return {
          content: 'policy knowledge text',
          raw: {
            newVariables: {
              selected_knowledge_base: 'stage_gift'
            }
          }
        };
      }
      return {
        content: '根据“policy knowledge text”案例，我给出回答：policy answer',
        raw: {}
      };
    }
  });

  assert.equal(capturedOptions.chatId, 'policy-qa-test-session');
  assert.equal(capturedOptions.variables.str, '阶段性买赠');
  assert.equal(capturedOptions.variables.selected_knowledge_base, 'stage_gift');
  assert.equal(capturedOptions.variables.active_permission, 'region-a');
});

test('policy_qa reports FastGPT interaction result without answer as workflow issue', async () => {
  const result = await policyQaCapability.run({
    session: {
      id: 'test-session',
      username: 'tester',
      activePermission: null
    },
    message: '阶段性买赠相关政策',
    callAgentFn: async () => ({
      content: '',
      raw: {
        id: 'policy-qa-test-session',
        choices: [
          {
            message: {
              role: 'assistant',
              content: ''
            }
          }
        ],
        responseData: [
          {
            moduleName: '用户选择',
            moduleType: 'userSelect',
            userSelectResult: '阶段性买赠相关政策'
          }
        ]
      }
    })
  });

  assert.equal(result.status, 'workflow_incomplete');
  assert.match(result.assistantReply, /FastGPT/);
  assert.equal(result.artifacts[0].type, 'policy_qa_result');
  assert.equal(result.artifacts[0].status, 'workflow_incomplete');
  assert.equal(result.artifacts[0].result.code, 'FASTGPT_INTERACTION_RESULT_WITHOUT_ANSWER');
  assert.equal(result.artifacts[0].result.selectedValue, '阶段性买赠相关政策');
});

test('policy_qa card entry uses the isolated card agent and chat namespace', async () => {
  const capturedAgentNames = [];
  let capturedPolicyOptions;

  const result = await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: 'region-a',
      messages: []
    },
    message: '\u653f\u7b56\u95ee\u7b54',
    capabilityContext: {
      entrySource: 'composer_card'
    },
    callAgentFn: async (agentName, options) => {
      capturedAgentNames.push(agentName);
      if (agentName === 'policyQaCard') {
        capturedPolicyOptions = options;
        return {
          content: 'card policy knowledge',
          raw: {}
        };
      }
      return {
        content: 'card policy answer',
        raw: {}
      };
    }
  });

  assert.deepEqual(capturedAgentNames, ['policyQaCard']);
  assert.equal(capturedPolicyOptions.chatId, 'policy-qa-card-card-session');
  assert.equal(result.assistantReply, 'card policy knowledge');
  assert.equal(result.artifacts[0].payload.entrySource, 'composer_card');
  assert.equal(result.artifacts[0].metadata.entrySource, 'composer_card');
});

test('policy_qa card continuation keeps its agent, chatId and entry marker', async () => {
  let capturedAgentName;
  let capturedOptions;

  const result = await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: null,
      messages: []
    },
    message: 'continue',
    capabilityContext: {
      entrySource: 'composer_card',
      chatId: 'policy-qa-card-card-session-node-1'
    },
    callAgentFn: async (agentName, options) => {
      capturedAgentName = agentName;
      capturedOptions = options;
      return {
        content: '',
        interactive: {
          type: 'userSelect',
          params: {
            description: 'choose',
            userSelectOptions: [{ label: 'A', value: 'A' }]
          }
        },
        raw: {}
      };
    }
  });

  assert.equal(capturedAgentName, 'policyQaCard');
  assert.equal(capturedOptions.chatId, 'policy-qa-card-card-session-node-1');
  assert.equal(result.artifacts[0].payload.entrySource, 'composer_card');
  assert.equal(result.artifacts[0].metadata.entrySource, 'composer_card');
});

test('policy_qa card variables do not reuse semantic policy variables', async () => {
  let capturedOptions;

  await policyQaCapability.run({
    session: {
      id: 'card-session',
      username: 'tester',
      activePermission: 'region-a',
      messages: [
        {
          role: 'assistant',
          metadata: {
            artifacts: [
              {
                skillCode: 'policy_qa',
                metadata: { source: 'policy_qa_api' },
                result: { raw: { newVariables: { semanticOnly: true } } }
              },
              {
                skillCode: 'policy_qa',
                payload: { entrySource: 'composer_card' },
                metadata: { source: 'policy_qa_api', entrySource: 'composer_card' },
                result: {
                  raw: {
                    newVariables: {
                      num: 3,
                      str: 'previous question',
                      str1: '核销管理',
                      nxPMkSDv: '0'
                    }
                  }
                }
              }
            ]
          }
        }
      ]
    },
    message: 'next',
    capabilityContext: {
      entrySource: 'composer_card'
    },
    callAgentFn: async (agentName, options) => {
      if (agentName === 'policyQaCard') {
        capturedOptions = options;
        return { content: 'card policy knowledge', raw: {} };
      }
      return { content: 'card policy answer', raw: {} };
    }
  });

  assert.equal(capturedOptions.variables.str1, '核销管理');
  assert.equal(capturedOptions.variables.str, undefined);
  assert.equal(capturedOptions.variables.num, undefined);
  assert.equal(capturedOptions.variables.nxPMkSDv, undefined);
  assert.equal(capturedOptions.variables.semanticOnly, undefined);
});
