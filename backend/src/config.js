import 'dotenv/config';

const defaultAiBaseUrl = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const defaultAiModel = 'qwen-plus';

export const config = {
  port: Number(process.env.PORT || 8787),
  aiBaseUrl: process.env.AI_BASE_URL || defaultAiBaseUrl,
  aiApiKey: process.env.AI_API_KEY || '',
  aiModel: process.env.AI_MODEL || defaultAiModel,
  aiProvider: process.env.AI_PROVIDER || 'openai-compatible',
  aiChatId: process.env.AI_CHAT_ID || '',
  formAgentBaseUrl: process.env.FORM_AGENT_BASE_URL || process.env.AI_BASE_URL || defaultAiBaseUrl,
  formAgentApiKey: process.env.FORM_AGENT_API_KEY || process.env.AI_API_KEY || '',
  formAgentModel: process.env.FORM_AGENT_MODEL || process.env.AI_MODEL || defaultAiModel,
  formAgentProvider: process.env.FORM_AGENT_PROVIDER || process.env.AI_PROVIDER || 'openai-compatible',
  formAgentChatId: process.env.FORM_AGENT_CHAT_ID || process.env.AI_CHAT_ID || '',
  productDataTable: process.env.PRODUCT_DATA_TABLE || 'QinXiaoHuang.`陕西秦小皇测算数据汇总2_bak_puredash`',
  employeeInfoTable: process.env.EMPLOYEE_INFO_TABLE || 'QinXiaoHuang.`员工信息`',
  superAdminUsernames: (process.env.SUPER_ADMIN_USERNAMES || 'zhuxinan1')
    .split(',')
    .map((username) => username.trim().toLowerCase())
    .filter(Boolean),
  mysql: {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'MARKETING-CALCULATION'
  }
};

export function requireAiConfig() {
  if (!config.aiApiKey) {
    const error = new Error('AI_API_KEY is not configured.');
    error.statusCode = 500;
    throw error;
  }
}
