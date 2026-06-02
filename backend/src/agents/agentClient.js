import { getAgentConfig } from './agentRegistry.js';

function joinUrl(baseUrl, path) {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function chatCompletionsUrl(baseUrl) {
  const normalized = baseUrl.replace(/\/+$/, '');
  return normalized.endsWith('/v1') ? joinUrl(normalized, '/chat/completions') : joinUrl(normalized, '/v1/chat/completions');
}

export async function callAgent(agentName, { messages, chatId, detail = false }) {
  const agent = getAgentConfig(agentName);
  const resolvedChatId = chatId || agent.chatId;
  const body = {
    stream: false,
    messages
  };

  if (agent.model) body.model = agent.model;
  if (agent.provider === 'fastgpt-compatible' && resolvedChatId) {
    body.chatId = resolvedChatId;
    body.detail = detail;
  }

  let response;
  try {
    response = await fetch(chatCompletionsUrl(agent.baseUrl), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${agent.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
  } catch (cause) {
    const error = new Error(
      `无法连接 ${agent.name}：${cause?.cause?.code || cause?.code || cause?.message || 'network error'}`
    );
    error.statusCode = 502;
    error.details = {
      baseUrl: agent.baseUrl,
      hint: '请确认当前电脑可以访问 Agent API 地址，必要时连接内网/VPN或配置代理。'
    };
    throw error;
  }

  const text = await response.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    payload = { raw: text };
  }

  if (!response.ok) {
    const error = new Error(payload?.message || payload?.error?.message || `${agent.name} request failed.`);
    error.statusCode = response.status;
    error.details = payload;
    throw error;
  }

  return {
    content: payload?.choices?.[0]?.message?.content || '',
    raw: payload
  };
}
