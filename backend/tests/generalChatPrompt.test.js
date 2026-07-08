import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGeneralChatMessages } from '../src/capabilities/generalChat/index.js';

test('general_chat prompt defines the assistant as a marketing middle-platform dispatcher', () => {
  const messages = buildGeneralChatMessages({
    session: {
      messages: []
    },
    message: '你是谁'
  });
  const systemPrompt = messages[0].content;

  assert.match(systemPrompt, /营销中台助手/);
  assert.match(systemPrompt, /主控调度 AI/);
  assert.match(systemPrompt, /政策测算/);
  assert.match(systemPrompt, /产品数据查询/);
  assert.match(systemPrompt, /政策问答/);
  assert.doesNotMatch(systemPrompt, /单一的测算机器人。回答普通聊天/);
});
