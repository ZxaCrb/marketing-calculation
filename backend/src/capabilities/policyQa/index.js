import { callAgent } from '../../agents/agentClient.js';

const POLICY_QA_CARD_ENTRY_SOURCE = 'composer_card';
const POLICY_QA_CATEGORY_VARIABLE = 'str1';

function resolvePolicyQaEntrySource(capabilityContext = {}) {
  return capabilityContext?.entrySource === POLICY_QA_CARD_ENTRY_SOURCE ? POLICY_QA_CARD_ENTRY_SOURCE : 'semantic';
}

function resolvePolicyQaAgentName(entrySource) {
  return entrySource === POLICY_QA_CARD_ENTRY_SOURCE ? 'policyQaCard' : 'policyQa';
}

function entrySourceProperties(entrySource) {
  return entrySource === POLICY_QA_CARD_ENTRY_SOURCE ? { entrySource } : {};
}

function buildPolicyQaMessages({ message }) {
  return [
    {
      role: 'user',
      content: message
    }
  ];
}

function buildPolicyQaAnswerMessages({ question, knowledgeContent }) {
  return [
    {
      role: 'system',
      content: [
        '你负责把政策知识库检索结果整理成面向用户的中文回答。',
        '只能依据用户问题和“知识库返回内容”回答，不得使用外部常识或自行补充政策规则。',
        '如果知识库返回内容不能直接支撑回答，必须明确说明知识库依据不足，不要猜测。',
        '回答必须使用这个格式：根据“<从知识库返回内容中摘取的最相关案例或依据；如果依据不足，写知识库未返回足够相关内容>”案例，我给出回答：<回答>',
        '不要编造知识库没有出现的案例、金额、时间、对象、条件或流程。'
      ].join('\n')
    },
    {
      role: 'user',
      content: [`用户问题：${question}`, '', '知识库返回内容：', knowledgeContent].join('\n')
    }
  ];
}

function formatUnavailableReply(error) {
  const detail = [error.code, error.message].filter(Boolean).join(' / ');
  return detail
    ? `\u6211\u5df2\u8bc6\u522b\u8fd9\u662f\u96ea\u82b1\u5564\u9152\u4e1a\u52a1\u76f8\u5173\u7684\u653f\u7b56\u95ee\u7b54\uff0c\u4f46\u5f53\u524d\u65e0\u6cd5\u8fde\u63a5\u653f\u7b56\u77e5\u8bc6\u5e93\uff08${detail}\uff09\u3002\u8bf7\u786e\u8ba4\u540e\u7aef\u8fd0\u884c\u73af\u5883\u80fd\u8bbf\u95ee\u653f\u7b56\u95ee\u7b54 API\uff0c\u6216\u914d\u7f6e\u5185\u7f51/VPN/\u4ee3\u7406\u540e\u518d\u8bd5\u3002`
    : '\u6211\u5df2\u8bc6\u522b\u8fd9\u662f\u96ea\u82b1\u5564\u9152\u4e1a\u52a1\u76f8\u5173\u7684\u653f\u7b56\u95ee\u7b54\uff0c\u4f46\u5f53\u524d\u65e0\u6cd5\u8fde\u63a5\u653f\u7b56\u77e5\u8bc6\u5e93\u3002\u8bf7\u786e\u8ba4\u540e\u7aef\u8fd0\u884c\u73af\u5883\u80fd\u8bbf\u95ee\u653f\u7b56\u95ee\u7b54 API\uff0c\u6216\u914d\u7f6e\u5185\u7f51/VPN/\u4ee3\u7406\u540e\u518d\u8bd5\u3002';
}

function unavailableResult(error) {
  const entrySource = error.entrySource || 'semantic';
  return {
    assistantReply: formatUnavailableReply(error),
    status: 'unavailable',
    missingFields: [],
    uncertainFields: [],
    parseError: false,
    artifacts: [
      {
        type: 'policy_qa_result',
        title: 'Policy Q&A result',
        status: 'unavailable',
          payload: {
            question: error.question,
            ...entrySourceProperties(entrySource)
        },
        result: {
          error: error.message,
          code: error.code || 'POLICY_QA_UNAVAILABLE'
        },
          metadata: {
            unavailable: true,
            ...entrySourceProperties(entrySource)
        }
      }
    ]
  };
}

function isPlainObject(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function getArtifactRaw(artifact) {
  return artifact?.result?.raw || artifact?.payload?.raw || null;
}

function normalizeArtifactText(value) {
  return String(value || '').trim();
}

function policyCategoryProperties(policyCategory) {
  return policyCategory ? { policyCategory } : {};
}

function getPolicyQaCategoryFromRaw(raw) {
  return normalizeArtifactText(raw?.newVariables?.[POLICY_QA_CATEGORY_VARIABLE]);
}

function getLatestPolicyQaCategory(session, entrySource = 'semantic') {
  const artifacts = getPolicyQaArtifacts(session, entrySource);
  for (const artifact of [...artifacts].reverse()) {
    if (!isPolicyQaArtifact(artifact)) continue;
    const savedCategory = normalizeArtifactText(artifact?.payload?.policyCategory || artifact?.metadata?.policyCategory);
    if (savedCategory) return savedCategory;
    const rawCategory = getPolicyQaCategoryFromRaw(getArtifactRaw(artifact));
    if (rawCategory) return rawCategory;
  }
  return '';
}

function resolvePolicyQaCategory({ session, raw, entrySource = 'semantic' }) {
  return getPolicyQaCategoryFromRaw(raw) || getLatestPolicyQaCategory(session, entrySource);
}

function getLatestUserMessageId(session) {
  const messages = Array.isArray(session.messages) ? session.messages : [];
  const latestUserMessage = [...messages].reverse().find((message) => message?.role === 'user' && message?.id);
  return latestUserMessage ? String(latestUserMessage.id).replace(/[^\w-]/g, '') : '';
}

function buildFreshPolicyQaChatId({ session, entrySource = 'semantic' }) {
  const latestUserMessageId = getLatestUserMessageId(session);
  const prefix = entrySource === POLICY_QA_CARD_ENTRY_SOURCE ? 'policy-qa-card' : 'policy-qa';
  return latestUserMessageId ? `${prefix}-${session.id}-turn-${latestUserMessageId}` : `${prefix}-${session.id}-turn-next`;
}

function getPolicyQaArtifacts(session, entrySource = 'semantic') {
  const messages = Array.isArray(session.messages) ? session.messages : [];
  return messages
    .flatMap((message) => (Array.isArray(message?.metadata?.artifacts) ? message.metadata.artifacts : []))
    .filter((artifact) => {
      const artifactEntrySource = artifact?.payload?.entrySource || artifact?.metadata?.entrySource || 'semantic';
      return artifactEntrySource === entrySource;
    });
}

function isPolicyQaArtifact(artifact) {
  return (
    artifact?.skillCode === 'policy_qa' ||
    artifact?.metadata?.source === 'policy_qa_api' ||
    artifact?.metadata?.capabilityCode === 'policy_qa' ||
    artifact?.payload?.capabilityCode === 'policy_qa' ||
    artifact?.type === 'policy_qa_result' ||
    artifact?.type === 'fastgpt_interactive'
  );
}

function isFeedbackSelectionValue(value) {
  return /满意|完美|重新描述|评价|反馈/.test(normalizeArtifactText(value));
}

function isFeedbackInteractive(interactive) {
  const description = normalizeArtifactText(interactive?.params?.description);
  const options = Array.isArray(interactive?.params?.userSelectOptions) ? interactive.params.userSelectOptions : [];
  const optionText = options.map((option) => normalizeArtifactText(option?.value || option?.label || option?.key)).join(' ');
  return /是否满意|满意|评价|反馈/.test(`${description} ${optionText}`) && isFeedbackSelectionValue(optionText);
}

function isPolicyCategoryInteractive(interactive, policyCategory) {
  if (interactive?.type !== 'userSelect' || !policyCategory || isFeedbackInteractive(interactive)) return false;
  const options = Array.isArray(interactive?.params?.userSelectOptions) ? interactive.params.userSelectOptions : [];
  return options.some((option) =>
    [option?.value, option?.label, option?.key].some(
      (value) => normalizeArtifactText(value) === normalizeArtifactText(policyCategory)
    )
  );
}

function isFeedbackInteractionNode(interactionNode) {
  return /评价|满意|反馈/.test(
    [
      interactionNode?.moduleName,
      interactionNode?.moduleType,
      interactionNode?.userSelectResult,
      interactionNode?.userInputResult,
      interactionNode?.formInputResult
    ]
      .map(normalizeArtifactText)
      .join(' ')
  );
}

function shouldStartFreshChatAfterLatestArtifact(session, entrySource = 'semantic') {
  const latestArtifact = [...getPolicyQaArtifacts(session, entrySource)].reverse().find(isPolicyQaArtifact);
  if (!latestArtifact) return false;
  if (latestArtifact.type === 'fastgpt_interactive') {
    return isFeedbackInteractive(latestArtifact.payload?.interactive);
  }
  if (latestArtifact?.result?.code === 'FASTGPT_INTERACTION_RESULT_WITHOUT_ANSWER') {
    return isFeedbackInteractionNode(latestArtifact.result);
  }
  const interactionNode = findInteractionResultWithoutAnswer(getArtifactRaw(latestArtifact));
  if (interactionNode) {
    const selectedValue =
      interactionNode?.userSelectResult ?? interactionNode?.userInputResult ?? interactionNode?.formInputResult ?? '';
    return isFeedbackInteractionNode(interactionNode) && isFeedbackSelectionValue(selectedValue);
  }
  return false;
}

function buildPolicyQaChatId({ session, capabilityContext = {} }) {
  const entrySource = resolvePolicyQaEntrySource(capabilityContext);
  const contextChatId = String(capabilityContext?.chatId || '').trim();
  if (contextChatId) return contextChatId;
  if (shouldStartFreshChatAfterLatestArtifact(session, entrySource)) {
    return buildFreshPolicyQaChatId({ session, entrySource });
  }

  const prefix = entrySource === POLICY_QA_CARD_ENTRY_SOURCE ? 'policy-qa-card' : 'policy-qa';
  return `${prefix}-${session.id}`;
}

function getLatestPolicyQaVariables(session, entrySource = 'semantic') {
  const messages = Array.isArray(session.messages) ? session.messages : [];
  for (const message of [...messages].reverse()) {
      const artifacts = Array.isArray(message?.metadata?.artifacts) ? message.metadata.artifacts : [];
      for (const artifact of [...artifacts].reverse()) {
        if (artifact?.skillCode !== 'policy_qa' && artifact?.metadata?.source !== 'policy_qa_api') continue;
        const artifactEntrySource = artifact?.payload?.entrySource || artifact?.metadata?.entrySource || 'semantic';
        if (artifactEntrySource !== entrySource) continue;
        const newVariables = getArtifactRaw(artifact)?.newVariables;
        if (isPlainObject(newVariables)) return newVariables;
      }
    }

  return {};
}

function buildPolicyQaVariables({ session, entrySource = 'semantic' }) {
  if (entrySource === POLICY_QA_CARD_ENTRY_SOURCE) {
    const policyCategory = getLatestPolicyQaCategory(session, entrySource);
    return {
      ...(policyCategory ? { [POLICY_QA_CATEGORY_VARIABLE]: policyCategory } : {}),
      active_permission: session.activePermission || ''
    };
  }

  return {
    ...getLatestPolicyQaVariables(session, entrySource),
    active_permission: session.activePermission || ''
  };
}

function findInteractionResultWithoutAnswer(raw) {
  const responseData = Array.isArray(raw?.responseData) ? raw.responseData : [];
  return responseData.find(
    (item) =>
      (item?.moduleType === 'userSelect' && Object.hasOwn(item, 'userSelectResult')) ||
      (item?.moduleType === 'userInput' &&
        (Object.hasOwn(item, 'userInputResult') || Object.hasOwn(item, 'formInputResult')))
  );
}

function interactionResultWithoutAnswer({ message, interactionNode, raw, entrySource = 'semantic', policyCategory = '' }) {
  const selectedValue =
    interactionNode?.userSelectResult ?? interactionNode?.userInputResult ?? interactionNode?.formInputResult ?? '';
  if (isFeedbackInteractionNode(interactionNode) && isFeedbackSelectionValue(selectedValue)) {
    return {
      assistantReply: '\u5df2\u8bb0\u5f55\u672c\u6b21\u56de\u7b54\u8bc4\u4ef7\u3002',
      status: 'answered',
      missingFields: [],
      uncertainFields: [],
      parseError: false,
      raw,
      artifacts: [
        {
          type: 'policy_qa_result',
          title: 'Policy Q&A result',
          status: 'answered',
          payload: {
            question: message,
            ...policyCategoryProperties(policyCategory),
            ...entrySourceProperties(entrySource)
          },
          result: {
            code: 'FASTGPT_FEEDBACK_RECORDED',
            moduleType: interactionNode?.moduleType || '',
            moduleName: interactionNode?.moduleName || '',
            selectedValue,
            raw
          },
          metadata: {
            source: 'policy_qa_api',
            ...policyCategoryProperties(policyCategory),
            ...entrySourceProperties(entrySource)
          }
        }
      ]
    };
  }

  return {
    assistantReply:
      '\u653f\u7b56\u95ee\u7b54\u63a5\u53e3\u5df2\u8fd4\u56de\uff0c\u4f46 FastGPT \u8fd4\u56de\u7684\u662f\u4ea4\u4e92\u8282\u70b9\u7ed3\u679c\uff0c\u800c\u4e0d\u662f\u6700\u7ec8\u7b54\u6848\u3002\u8bf7\u68c0\u67e5 FastGPT \u5de5\u4f5c\u6d41\u4e2d\u201c\u7528\u6237\u9009\u62e9/\u8868\u5355\u8f93\u5165\u201d\u8282\u70b9\u540e\u9762\u662f\u5426\u8fde\u63a5\u4e86\u77e5\u8bc6\u5e93\u68c0\u7d22\u3001AI \u5bf9\u8bdd\u6216\u6307\u5b9a\u56de\u590d\u8282\u70b9\u3002',
    status: 'workflow_incomplete',
    missingFields: [],
    uncertainFields: [],
    parseError: false,
    raw,
    artifacts: [
      {
        type: 'policy_qa_result',
        title: 'Policy Q&A result',
        status: 'workflow_incomplete',
        payload: {
          question: message,
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        },
        result: {
          code: 'FASTGPT_INTERACTION_RESULT_WITHOUT_ANSWER',
          moduleType: interactionNode?.moduleType || '',
          moduleName: interactionNode?.moduleName || '',
          selectedValue,
          raw
        },
        metadata: {
          source: 'policy_qa_api',
          needsFastGptWorkflowFix: true,
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        }
      }
    ]
  };
}

function interactiveResult({ chatId, message, interactive, raw, entrySource = 'semantic', policyCategory = '' }) {
  const description = String(interactive?.params?.description || '').trim();
  const nonBlocking = isFeedbackInteractive(interactive);
  return {
    assistantReply: description || '\u8bf7\u8865\u5145\u653f\u7b56\u95ee\u7b54\u6240\u9700\u7684\u4fe1\u606f\u540e\u7ee7\u7eed\u3002',
    status: 'interactive_required',
    missingFields: [],
    uncertainFields: [],
    parseError: false,
    artifacts: [
      {
        type: 'fastgpt_interactive',
        title: description || 'FastGPT interactive prompt',
        status: 'pending',
        payload: {
          question: message,
          chatId,
          capabilityCode: 'policy_qa',
          interactive,
          nonBlocking,
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        },
        result: {
          raw
        },
        metadata: {
          source: 'policy_qa_api',
          capabilityCode: 'policy_qa',
          interactiveType: interactive?.type || '',
          nonBlocking,
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        }
      }
    ]
  };
}

function answerGenerationUnavailableResult({ message, knowledgeContent, raw, error, entrySource = 'semantic' }) {
  const detail = [error?.code, error?.message].filter(Boolean).join(' / ');
  return {
    assistantReply: detail
      ? `政策知识库已返回相关内容，但当前无法生成基于知识的回答（${detail}）。请稍后再试。`
      : '政策知识库已返回相关内容，但当前无法生成基于知识的回答。请稍后再试。',
    status: 'unavailable',
    missingFields: [],
    uncertainFields: [],
    parseError: false,
    raw,
    artifacts: [
      {
        type: 'policy_qa_result',
        title: 'Policy Q&A result',
        status: 'unavailable',
        payload: {
          question: message,
          ...entrySourceProperties(entrySource)
        },
        result: {
          knowledgeContent,
          raw,
          error: error?.message || 'Answer generation failed.',
          code: error?.statusCode ? `HTTP_${error.statusCode}` : 'POLICY_QA_ANSWER_GENERATION_UNAVAILABLE'
        },
        metadata: {
          source: 'policy_qa_api',
          answerGenerationUnavailable: true,
          ...entrySourceProperties(entrySource)
        }
      }
    ]
  };
}

function answeredResult({
  message,
  content,
  knowledgeContent,
  raw,
  answerRaw,
  artifacts = [],
  entrySource = 'semantic',
  policyCategory = ''
}) {
  return {
    assistantReply: content || '\u653f\u7b56\u95ee\u7b54\u63a5\u53e3\u5df2\u8fd4\u56de\uff0c\u4f46\u672a\u8bc6\u522b\u5230\u53ef\u5c55\u793a\u7684\u5185\u5bb9\u3002',
    status: 'answered',
    missingFields: [],
    uncertainFields: [],
    parseError: false,
    raw,
    artifacts: [
      {
        type: 'policy_qa_result',
        title: 'Policy Q&A result',
        status: 'answered',
        payload: {
          question: message,
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        },
        result: {
          content,
          knowledgeContent,
          answerRaw,
          raw
        },
        metadata: {
          source: 'policy_qa_api',
          ...policyCategoryProperties(policyCategory),
          ...entrySourceProperties(entrySource)
        }
      },
      ...artifacts
    ]
  };
}

async function generatePolicyQaAnswer({ session, message, chatId, knowledgeContent, callAgentFn }) {
  const result = await callAgentFn('general', {
    chatId: `policy-qa-answer-${chatId}`,
    messages: buildPolicyQaAnswerMessages({
      question: message,
      knowledgeContent
    }),
    logContext: {
      conversationId: session.id,
      username: session.username
    }
  });

  return {
    content: String(result.content || '').trim(),
    raw: result.raw
  };
}

export const policyQaCapability = {
  code: 'policy_qa',
  async run({ session, message, capabilityContext = {}, callAgentFn = callAgent }) {
    const entrySource = resolvePolicyQaEntrySource(capabilityContext);
    const policyQaAgentName = resolvePolicyQaAgentName(entrySource);
    try {
      let chatId = buildPolicyQaChatId({ session, capabilityContext });
      const variables = buildPolicyQaVariables({ session, entrySource });
      const executePolicyQaCall = (targetChatId, targetMessage = message) =>
        callAgentFn(policyQaAgentName, {
          chatId: targetChatId,
          detail: true,
          variables,
          messages: buildPolicyQaMessages({ message: targetMessage }),
          logContext: {
            conversationId: session.id,
            username: session.username
          }
        });
      let result = await executePolicyQaCall(chatId);

      let knowledgeContent = String(result.content || '').trim();
      let interactionNode = findInteractionResultWithoutAnswer(result.raw);
      let policyCategory = resolvePolicyQaCategory({ session, raw: result.raw, entrySource });
      if (!String(capabilityContext?.chatId || '').trim() && !knowledgeContent && interactionNode && isFeedbackInteractionNode(interactionNode)) {
        const freshChatId = buildFreshPolicyQaChatId({ session, entrySource });
        if (freshChatId !== chatId) {
          chatId = freshChatId;
          result = await executePolicyQaCall(chatId);
          knowledgeContent = String(result.content || '').trim();
          interactionNode = findInteractionResultWithoutAnswer(result.raw);
          policyCategory = resolvePolicyQaCategory({ session, raw: result.raw, entrySource });
        }
      }

      if (
        entrySource === POLICY_QA_CARD_ENTRY_SOURCE &&
        isPolicyCategoryInteractive(result.interactive, policyCategory)
      ) {
        await executePolicyQaCall(chatId, policyCategory);
        result = await executePolicyQaCall(chatId, message);
        knowledgeContent = String(result.content || '').trim();
        interactionNode = findInteractionResultWithoutAnswer(result.raw);
        policyCategory = resolvePolicyQaCategory({ session, raw: result.raw, entrySource });
      }

      if (result.interactive) {
        const interaction = interactiveResult({
          chatId,
          message,
          interactive: result.interactive,
          raw: result.raw,
          entrySource,
          policyCategory
        });
        if (knowledgeContent) {
          if (entrySource === POLICY_QA_CARD_ENTRY_SOURCE) {
            return answeredResult({
              message,
              content: knowledgeContent,
              knowledgeContent,
              raw: result.raw,
              artifacts: interaction.artifacts,
              entrySource,
              policyCategory
            });
          }
          let answer;
          try {
            answer = await generatePolicyQaAnswer({
              session,
              message,
              chatId,
              knowledgeContent,
              callAgentFn
            });
          } catch (error) {
            return answerGenerationUnavailableResult({
              message,
              knowledgeContent,
              raw: result.raw,
              error,
              entrySource
            });
          }
          return answeredResult({
            message,
            content: answer.content,
            knowledgeContent,
            raw: result.raw,
            answerRaw: answer.raw,
            artifacts: interaction.artifacts,
            entrySource,
            policyCategory
          });
        }
        return interactiveResult({
          chatId,
          message,
          interactive: result.interactive,
          raw: result.raw,
          entrySource,
          policyCategory
        });
      }

      if (!knowledgeContent && interactionNode) {
        return interactionResultWithoutAnswer({
          message,
          interactionNode,
          raw: result.raw,
          entrySource,
          policyCategory
        });
      }

      if (knowledgeContent) {
        if (entrySource === POLICY_QA_CARD_ENTRY_SOURCE) {
          return answeredResult({
            message,
            content: knowledgeContent,
            knowledgeContent,
            raw: result.raw,
            entrySource,
            policyCategory
          });
        }
        let answer;
        try {
          answer = await generatePolicyQaAnswer({
            session,
            message,
            chatId,
            knowledgeContent,
            callAgentFn
          });
        } catch (error) {
          return answerGenerationUnavailableResult({
            message,
            knowledgeContent,
            raw: result.raw,
            error,
            entrySource
          });
        }

        return answeredResult({
          message,
          content: answer.content,
          knowledgeContent,
          raw: result.raw,
          answerRaw: answer.raw,
          entrySource,
          policyCategory
        });
      }

      return answeredResult({
        message,
        content: '',
        knowledgeContent,
        raw: result.raw,
        entrySource,
        policyCategory
      });
    } catch (error) {
      return unavailableResult({
        question: message,
        message: error.message,
        code: error.statusCode ? `HTTP_${error.statusCode}` : undefined,
        entrySource
      });
    }
  }
};
