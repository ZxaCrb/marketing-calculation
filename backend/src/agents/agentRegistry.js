import { config } from '../config.js';

export const agentRegistry = {
  formFiller: {
    name: 'Form filler Agent',
    provider: config.formAgentProvider,
    baseUrl: config.formAgentBaseUrl,
    apiKey: config.formAgentApiKey,
    model: config.formAgentModel,
    chatId: config.formAgentChatId
  },
  general: {
    name: 'General Agent',
    provider: config.aiProvider,
    baseUrl: config.aiBaseUrl,
    apiKey: config.aiApiKey,
    model: config.aiModel,
    chatId: config.aiChatId
  },
    policyQa: {
      name: 'Policy Q&A Agent',
      provider: config.policyQaAgentProvider,
      baseUrl: config.policyQaAgentBaseUrl,
      apiKey: config.policyQaAgentApiKey,
      model: config.policyQaAgentModel,
      chatId: config.policyQaAgentChatId
    },
    policyQaCard: {
      name: 'Policy Q&A Card Agent',
      provider: config.policyQaCardAgentProvider,
      baseUrl: config.policyQaCardAgentBaseUrl,
      apiKey: config.policyQaCardAgentApiKey,
      model: config.policyQaCardAgentModel,
      chatId: config.policyQaCardAgentChatId
    }
};

export function getAgentConfig(agentName) {
  const agent = agentRegistry[agentName];
  if (!agent) {
    const error = new Error(`Unknown agent: ${agentName}`);
    error.statusCode = 500;
    throw error;
  }
  if (!agent.baseUrl) {
    const error = new Error(`${agentName} API base URL is not configured.`);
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
