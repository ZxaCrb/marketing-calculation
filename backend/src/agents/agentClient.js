import { getAgentConfig } from './agentRegistry.js';
import { recordAiCallLog } from '../db/logRepository.js';

function joinUrl(baseUrl, path) {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function chatCompletionsUrl(baseUrl) {
  const normalized = baseUrl.replace(/\/+$/, '');
  return normalized.endsWith('/v1') ? joinUrl(normalized, '/chat/completions') : joinUrl(normalized, '/v1/chat/completions');
}

function nowMs() {
  return Date.now();
}

function normalizeContentValue(value) {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return normalizeContentValue(value.content ?? value.text ?? value.value ?? '');
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => normalizeContentValue(item?.text ?? item?.content ?? item))
      .filter(Boolean)
      .join('');
  }
  return '';
}

function extractPluginOutputContent(pluginOutput) {
  if (!pluginOutput || typeof pluginOutput !== 'object') return '';
  return (
    normalizeContentValue(pluginOutput.result) ||
    normalizeContentValue(pluginOutput.answer) ||
    normalizeContentValue(pluginOutput.content) ||
    normalizeContentValue(pluginOutput.output) ||
    normalizeContentValue(pluginOutput.text)
  );
}

function extractResponseDataContent(responseData) {
  if (!Array.isArray(responseData)) return '';

  const pluginOutputItem = [...responseData]
    .reverse()
    .find((item) => item?.moduleType === 'pluginOutput' || item?.nodeId === 'pluginOutput');
  const pluginOutputContent = extractPluginOutputContent(pluginOutputItem?.pluginOutput);
  if (pluginOutputContent) return pluginOutputContent;

  for (const item of [...responseData].reverse()) {
    const directContent =
      normalizeContentValue(item?.answer) ||
      normalizeContentValue(item?.content) ||
      normalizeContentValue(item?.output) ||
      normalizeContentValue(item?.text);
    if (directContent) return directContent;

    const historyAiContent = [...(item?.historyPreview || [])]
      .reverse()
      .find((message) => message?.obj === 'AI')?.value;
    const normalizedHistoryAiContent = normalizeContentValue(historyAiContent);
    if (normalizedHistoryAiContent) return normalizedHistoryAiContent;
  }

  return '';
}

function isFastGptInteractive(value) {
  if (!value || typeof value !== 'object') return false;
  if (value.type === 'userSelect') return Array.isArray(value.params?.userSelectOptions);
  if (value.type === 'userInput') return Array.isArray(value.params?.inputForm);
  return false;
}

function findFastGptInteractive(value, depth = 0) {
  if (!value || depth > 8) return null;
  if (isFastGptInteractive(value)) return value;
  if (isFastGptInteractive(value?.interactive)) return value.interactive;

  if (Array.isArray(value)) {
    for (const item of value) {
      const interactive = findFastGptInteractive(item, depth + 1);
      if (interactive) return interactive;
    }
    return null;
  }

  if (typeof value !== 'object') return null;

  for (const key of ['choices', 'message', 'content', 'data', 'responseData', 'interactive']) {
    const interactive = findFastGptInteractive(value[key], depth + 1);
    if (interactive) return interactive;
  }

  return null;
}

export function extractAgentContent(payload) {
  return (
    normalizeContentValue(payload?.choices?.[0]?.message?.content) ||
    normalizeContentValue(payload?.choices?.[0]?.delta?.content) ||
    extractResponseDataContent(payload?.responseData) ||
    normalizeContentValue(payload?.answer) ||
    normalizeContentValue(payload?.content) ||
    normalizeContentValue(payload?.output) ||
    normalizeContentValue(payload?.result) ||
    normalizeContentValue(payload?.raw)
  );
}

export function extractAgentInteractive(payload) {
  return findFastGptInteractive(payload);
}

async function recordAiCallSafe(payload) {
  try {
    await recordAiCallLog(payload);
  } catch {
    // Logging must never block the user-facing AI flow.
  }
}

export async function callAgent(agentName, { messages, chatId, detail = false, variables, logContext = {} }) {
  const agent = getAgentConfig(agentName);
  const resolvedChatId = chatId || agent.chatId;
  const startedAt = nowMs();
  const body = {
    stream: false,
    messages
  };

  if (agent.model) body.model = agent.model;
  if (variables && typeof variables === 'object' && Object.keys(variables).length > 0) {
    body.variables = variables;
  }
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
    await recordAiCallSafe({
      conversationId: logContext.conversationId,
      username: logContext.username,
      agentName,
      model: agent.model,
      chatId: resolvedChatId,
      status: 'error',
      latencyMs: nowMs() - startedAt,
      requestMessages: messages,
      errorMessage: error.message
    });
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
    await recordAiCallSafe({
      conversationId: logContext.conversationId,
      username: logContext.username,
      agentName,
      model: agent.model,
      chatId: resolvedChatId,
      status: 'error',
      latencyMs: nowMs() - startedAt,
      requestMessages: messages,
      responseRaw: payload,
      errorMessage: error.message
    });
    throw error;
  }

  const content = extractAgentContent(payload);
  const interactive = extractAgentInteractive(payload);
  await recordAiCallSafe({
    conversationId: logContext.conversationId,
    username: logContext.username,
    agentName,
    model: agent.model,
    chatId: resolvedChatId,
    status: 'success',
    latencyMs: nowMs() - startedAt,
    requestMessages: messages,
    responseContent: content,
    responseRaw: payload
  });

  return {
    content,
    interactive,
    raw: payload
  };
}
