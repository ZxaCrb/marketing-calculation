import { callAgent } from '../../agents/agentClient.js';
import { capabilityCatalog } from '../catalog.js';
import { inferFunctionCode } from '../../functions/functionRouter.js';
import { buildIntentRouterMessages } from './prompt.js';

const DEFAULT_CONFIDENCE_THRESHOLD = 0.6;
const CAPABILITY_CODES = new Set(capabilityCatalog.map((capability) => capability.code));

function stripCodeFence(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
}

function parseDecision(content) {
  const parsed = JSON.parse(stripCodeFence(content));
  const targetCapability = String(parsed.target_capability || '').trim();
  if (!CAPABILITY_CODES.has(targetCapability)) {
    throw new Error(`Invalid routed capability: ${targetCapability}`);
  }

  const confidence = Number(parsed.confidence);
  return {
    targetCapability,
    shouldCallCapability: Boolean(parsed.should_call_capability),
    confidence: Number.isFinite(confidence) ? Math.max(0, Math.min(1, confidence)) : 0,
    reason: String(parsed.reason || '').trim(),
    clarifyingQuestion: String(parsed.clarifying_question || '').trim(),
    source: 'semantic'
  };
}

function fallbackDecision(message, reason) {
  const targetCapability = inferFunctionCode(message);
  return {
    targetCapability,
    shouldCallCapability: targetCapability !== 'general_chat',
    confidence: targetCapability === 'general_chat' ? 0.5 : 0.65,
    reason,
    clarifyingQuestion: '',
    source: 'keyword_fallback'
  };
}

export async function routeIntent({
  session,
  message,
  confidenceThreshold = DEFAULT_CONFIDENCE_THRESHOLD,
  callAgentFn = callAgent
}) {
  try {
    const result = await callAgentFn('general', {
      chatId: `intent-router-${session.id}`,
      messages: buildIntentRouterMessages({ message }),
      logContext: {
        conversationId: session.id,
        username: session.username
      }
    });
    const decision = parseDecision(result.content);
    if (decision.confidence < confidenceThreshold) {
      return {
        ...decision,
        targetCapability: 'general_chat',
        shouldCallCapability: false,
        source: 'semantic_low_confidence'
      };
    }
    return decision;
  } catch (error) {
    return fallbackDecision(message, `Intent router unavailable, used keyword fallback: ${error.message}`);
  }
}
