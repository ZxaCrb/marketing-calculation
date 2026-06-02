import { config } from '../config.js';

export const agentRegistry = {
  formFiller: {
    name: '表格填充 Agent',
    provider: config.formAgentProvider,
    baseUrl: config.formAgentBaseUrl,
    apiKey: config.formAgentApiKey,
    model: config.formAgentModel,
    chatId: config.formAgentChatId
  },
  general: {
    name: '通用 Agent',
    provider: config.aiProvider,
    baseUrl: config.aiBaseUrl,
    apiKey: config.aiApiKey,
    model: config.aiModel,
    chatId: config.aiChatId
  }
};

export function getAgentConfig(agentName) {
  const agent = agentRegistry[agentName];
  if (!agent) {
    const error = new Error(`Unknown agent: ${agentName}`);
    error.statusCode = 500;
    throw error;
  }
  if (!agent.apiKey) {
    const error = new Error(`${agentName} API key is not configured.`);
    error.statusCode = 500;
    throw error;
  }
  return agent;
}
