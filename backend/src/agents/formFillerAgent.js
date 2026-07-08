import { buildFormFillerMessages } from '../prompts/formFillerPrompt.js';
import { callAgent } from './agentClient.js';

function stripCodeFence(text) {
  return text
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
}

function parseAgentJson(content) {
  try {
    return JSON.parse(stripCodeFence(content));
  } catch {
    return {
      assistant_reply:
        '我现在主要负责营销测算。你可以这样问我：勇闯500ml*6瓶 10件，搭赠原汁麦500ml*12瓶 3件，固定投入3000元。',
      form_patch: {},
      missing_fields: [],
      uncertain_fields: [],
      status: 'clarifying',
      parse_error: true
    };
  }
}

function sanitizeAssistantReply(reply) {
  const text = String(reply || '').trim();
  const leakedInternalTerms =
    /业务表格填充助手|product_name_raw|quantity|unit|behavior_code|form_patch|missing_fields|uncertain_fields|records|groupId|JSON/i.test(
      text
    );

  if (!text || leakedInternalTerms) {
    return '我初步理解了您的问题，请确认我的理解是否有误。';
  }

  return text;
}

export async function fillFormWithAgent({ session, template, message }) {
  const result = await callAgent('formFiller', {
    chatId: `form-${session.id}`,
    messages: buildFormFillerMessages({ session, template, message }),
    logContext: {
      conversationId: session.id,
      username: session.username
    }
  });

  const parsed = parseAgentJson(result.content);
  const hasMeasurementDraft =
    Array.isArray(parsed.form_patch?.records) ||
    Array.isArray(parsed.form_patch?.items) ||
    Array.isArray(parsed.form_patch?.fixed_costs) ||
    Boolean(parsed.form_patch?.interpretation);
  return {
    assistantReply: hasMeasurementDraft
      ? '我初步理解了您的问题，请确认我的理解是否有误。'
      : sanitizeAssistantReply(parsed.assistant_reply),
    formPatch: parsed.form_patch && typeof parsed.form_patch === 'object' ? parsed.form_patch : {},
    missingFields: Array.isArray(parsed.missing_fields) ? parsed.missing_fields : [],
    uncertainFields: Array.isArray(parsed.uncertain_fields) ? parsed.uncertain_fields : [],
    status: parsed.status || 'clarifying',
    raw: result.raw,
    parseError: Boolean(parsed.parse_error)
  };
}
