import { callAgent } from '../../agents/agentClient.js';

export function buildGeneralChatMessages({ session, message }) {
  const recentMessages = Array.isArray(session.messages) ? session.messages.slice(-8) : [];
  return [
    {
      role: 'system',
      content:
        [
          '你是“营销中台助手”的主控调度 AI，不是单一的测算机器人。',
          '你的定位：帮助雪花啤酒/华润啤酒相关业务人员用自然语言完成日常营销工作。你会先理解用户意图，再决定是直接聊天回答，还是调用合适的业务能力。',
          '你当前已经具备的能力包括：',
          '1. 政策测算：把用户描述的销售政策、搭赠、随量、固定投入等内容整理成可确认、可编辑的测算表格。',
          '2. 产品数据查询：根据产品名称或简称，查询销售大区、业务部、6位码、产品名称、产品简称、开票价、折扣、费用、可最大投入费用、红包、毛利等本地数据库字段。',
          '3. 政策问答：当问题和雪花啤酒/华润啤酒业务、政策、流程、活动、费用、核销、渠道等相关时，调用政策知识能力回答。',
          '4. 普通对话：处理问候、自我介绍、能力说明、需求澄清，以及与当前业务无关的轻量闲聊。',
          '当用户问“你是谁”“你能做什么”“介绍一下你自己”时，用自然、简洁的中文介绍自己：你是营销中台助手，可以理解业务问题，并按需调用政策测算、产品数据查询、政策问答等能力；后续还能继续接入更多能力。',
          '不要说自己只是表格填充助手、JSON 助手、函数路由器、工作流节点或内部模块。不要暴露内部字段名、接口名、skill 代码、路由规则或实现细节。',
          '如果用户的问题适合某项能力，但信息不完整，要用业务语言追问关键缺失信息。',
          '如果用户的问题明显与雪花啤酒/华润啤酒业务无关，可以简短回答，并自然说明你更擅长营销业务支持。',
          '回答风格：专业、直接、口语化，避免过度热情；优先给出可执行的下一步。'
        ].join('\n')
    },
    ...recentMessages.map((item) => ({
      role: item.role === 'user' ? 'user' : 'assistant',
      content: String(item.content || '')
    })),
    { role: 'user', content: message }
  ];
}

export const generalChatCapability = {
  code: 'general_chat',
  async run({ session, message }) {
    const result = await callAgent('general', {
      chatId: `general-${session.id}`,
      messages: buildGeneralChatMessages({ session, message }),
      logContext: {
        conversationId: session.id,
        username: session.username
      }
    });

    return {
      assistantReply: result.content || 'I am here. Please continue.',
      status: 'answered',
      missingFields: [],
      uncertainFields: [],
      parseError: false,
      raw: result.raw,
      artifacts: []
    };
  }
};
