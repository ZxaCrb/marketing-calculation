import { config, requireAiConfig } from './config.js';

function joinUrl(baseUrl, path) {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function chatCompletionsUrl(baseUrl) {
  const normalized = baseUrl.replace(/\/+$/, '');
  return normalized.endsWith('/v1') ? joinUrl(normalized, '/chat/completions') : joinUrl(normalized, '/v1/chat/completions');
}

export async function askFastGpt({ messages, chatId }) {
  requireAiConfig();
  const resolvedChatId = chatId || config.aiChatId;
  const body = {
    stream: false,
    messages
  };

  if (config.aiModel) body.model = config.aiModel;
  if (config.aiProvider === 'fastgpt-compatible' && resolvedChatId) {
    body.chatId = resolvedChatId;
    body.detail = false;
  }

  let response;
  try {
    response = await fetch(chatCompletionsUrl(config.aiBaseUrl), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.aiApiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
  } catch (cause) {
    const error = new Error(
      `无法连接 FastGPT 服务：${cause?.cause?.code || cause?.code || cause?.message || 'network error'}`
    );
    error.statusCode = 502;
    error.details = {
      baseUrl: config.aiBaseUrl,
      hint: '请确认当前电脑可以访问 FastGPT 地址，必要时连接公司内网/VPN或配置代理。'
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
    const error = new Error(payload?.message || payload?.error?.message || 'FastGPT request failed.');
    error.statusCode = response.status;
    error.details = payload;
    throw error;
  }

  return {
    content: payload?.choices?.[0]?.message?.content || '',
    raw: payload
  };
}
