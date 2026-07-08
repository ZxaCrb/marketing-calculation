import { capabilityCatalog } from '../capabilities/catalog.js';

function matchesRoutingKeywords(text, capabilityCode) {
  const capability = capabilityCatalog.find((item) => item.code === capabilityCode);
  if (!capability?.routingKeywords?.length) return false;
  return capability.routingKeywords.some((keyword) => text.toLowerCase().includes(String(keyword).toLowerCase()));
}

function matchesSingleLetterProductField(text) {
  return /(?:^|[\s\u7684])(?:z|s|w)(?:$|[\s\u503c\u662f\u591a\u5c11?？])/i.test(text);
}

export function inferFunctionCode(message = '') {
  const text = String(message || '').trim();
  if (!text) return 'general_chat';
  if (matchesRoutingKeywords(text, 'product_query') || matchesSingleLetterProductField(text)) return 'product_query';
  if (matchesRoutingKeywords(text, 'marketing_calculation')) return 'marketing_calculation';
  if (matchesRoutingKeywords(text, 'policy_qa')) return 'policy_qa';
  return 'general_chat';
}
