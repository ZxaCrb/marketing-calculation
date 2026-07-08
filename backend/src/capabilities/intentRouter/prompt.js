import { capabilityCatalog } from '../catalog.js';

function publicCapabilityCatalog() {
  return capabilityCatalog.map((capability) => ({
    code: capability.code,
    name: capability.functionName || capability.name,
    description: capability.description,
    whenToUse: capability.whenToUse || [],
    whenNotToUse: capability.whenNotToUse || [],
    examples: capability.examples || [],
    artifactTypes: capability.artifactTypes || []
  }));
}

function capabilityCodeList() {
  return capabilityCatalog.map((capability) => capability.code).join(' | ');
}

export function buildIntentRouterMessages({ message }) {
  return [
    {
      role: 'system',
      content:
        [
          'You are the intent router for a Snow Beer / CR Beer marketing middle-platform assistant.',
          'Your job is to understand the user intent and choose exactly one capability when needed.',
          'The user-facing assistant can chat, introduce itself, clarify needs, and call business capabilities such as marketing calculation, product data query, and policy Q&A.',
          'You must not answer the user directly. Return only valid JSON.'
        ].join(' ')
    },
    {
      role: 'user',
      content: JSON.stringify(
        {
          available_capabilities: publicCapabilityCatalog(),
          rules: [
            'Choose general_chat for small talk or unclear requests.',
            'Choose general_chat when the user asks who the assistant is, what it can do, or asks for an introduction.',
            'Choose marketing_calculation only when the user asks to calculate, evaluate, or structure a marketing policy.',
            'Choose product_query only when the user asks for product data from the local product database, such as cost, price, invoice price, code, or product information.',
            'Choose policy_qa for Snow Beer / CR Beer business-related policy or process questions that are not product data lookup and not calculation.',
            'Do not choose policy_qa for pure greetings or unrelated general knowledge questions.',
            'If confidence is below 0.6, set should_call_capability to false and provide a clarifying_question.',
            'target_capability must be one of the available capability codes.'
          ],
          output_schema: {
            target_capability: capabilityCodeList(),
            should_call_capability: true,
            confidence: 0.0,
            reason: 'short reason in Chinese',
            clarifying_question: 'question in Chinese, empty when not needed'
          },
          user_message: message
        },
        null,
        2
      )
    }
  ];
}
