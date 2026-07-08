import { Router } from 'express';
import { createArtifacts } from '../artifacts/artifactRepository.js';
import { validateActivePermission } from '../db/permissionsRepository.js';
import { getFunctionTemplate } from '../functions/functionTemplates.js';
import { inferFunctionCode } from '../functions/functionRouter.js';
import { recordAuditSafe } from '../middleware/audit.js';
import { appendMessage, getOrCreateSession, updateMessageMetadata } from '../sessions/sessionStore.js';
import { routeIntent } from '../capabilities/intentRouter/index.js';
import { createSkillRun, updateSkillRun } from '../capabilities/skillRunRepository.js';
import { runSkill } from '../capabilities/runner.js';

export function createChatRoutes() {
  const router = Router();

  function summarizeArtifact(artifact) {
    return {
      id: artifact.id,
      type: artifact.type,
      title: artifact.title,
      status: artifact.status,
      result: artifact.result
    };
  }

  function explicitRouteDecision(functionCode) {
    return {
      targetCapability: functionCode,
      shouldCallCapability: functionCode !== 'general_chat',
      confidence: 1,
      reason: 'Explicit function_code was provided by the client.',
      clarifyingQuestion: '',
      source: 'explicit_request'
    };
  }

  function clarifyingSkillResult(decision) {
    return {
      skillCode: 'general_chat',
      skillName: 'General chat',
      assistantReply:
        decision.clarifyingQuestion ||
        '\u6211\u8fd8\u4e0d\u786e\u5b9a\u4f60\u662f\u60f3\u505a\u653f\u7b56\u6d4b\u7b97\u3001\u4ea7\u54c1\u67e5\u8be2\uff0c\u8fd8\u662f\u666e\u901a\u54a8\u8be2\u3002\u53ef\u4ee5\u518d\u8bf4\u5177\u4f53\u4e00\u70b9\u5417\uff1f',
      status: 'clarifying',
      missingFields: [],
      uncertainFields: [],
      parseError: false,
      artifacts: []
    };
  }

  router.post('/api/chat', async (req, res, next) => {
    let auditUsername = null;
    let auditSessionId = null;
    let skillRunId = null;
    const startedAt = Date.now();
    try {
      const {
        session_id: sessionId,
        username,
        active_permission: activePermission,
        function_code: requestedFunctionCode,
        capability_context: capabilityContext,
        message
      } = req.body || {};
      auditUsername = username;
      auditSessionId = sessionId;

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'message is required.' });
      }

      const validatedPermission = await validateActivePermission(username, activePermission);
      const initialFunctionCode = requestedFunctionCode || inferFunctionCode(message);
      const initialTemplate = getFunctionTemplate(initialFunctionCode);
      const session = await getOrCreateSession({
        sessionId,
        username,
        activePermission: validatedPermission,
        activeFunction: {
          function_code: initialTemplate.function_code,
          function_name: initialTemplate.function_name
        }
      });
      auditSessionId = session.id;

      const userMessage = await appendMessage(session.id, {
        role: 'user',
        content: message,
        createdAt: new Date().toISOString()
      });
      const skillSession = {
        ...session,
        messages: [...(session.messages || []), userMessage]
      };
      const routerDecision = requestedFunctionCode
        ? explicitRouteDecision(requestedFunctionCode)
        : await routeIntent({ session: skillSession, message });
      const routedFunctionCode = routerDecision.shouldCallCapability
        ? routerDecision.targetCapability
        : 'general_chat';
      const fallbackFunctionCode = inferFunctionCode(message);
      const functionCode = requestedFunctionCode || routedFunctionCode || fallbackFunctionCode;
      const template = getFunctionTemplate(functionCode);
      if (template.function_code !== initialTemplate.function_code) {
        await getOrCreateSession({
          sessionId: session.id,
          username,
          activePermission: validatedPermission,
          activeFunction: {
            function_code: template.function_code,
            function_name: template.function_name
          }
        });
      }
      skillRunId = (
        await createSkillRun({
          conversationId: session.id,
          userMessageId: userMessage.id,
          skillCode: template.function_code,
          input: {
            message,
            function_code: template.function_code,
            router_decision: routerDecision,
            capability_context: capabilityContext && typeof capabilityContext === 'object' ? capabilityContext : null
          }
        })
      ).id;

      const skillResult = routerDecision.source === 'semantic_low_confidence'
        ? clarifyingSkillResult(routerDecision)
        : await runSkill(template.function_code, {
            session: skillSession,
            template,
            message,
            capabilityContext: capabilityContext && typeof capabilityContext === 'object' ? capabilityContext : {}
          });
      const assistantReply = skillResult.assistantReply || '';

      const assistantMessage = await appendMessage(session.id, {
        role: 'assistant',
        content: assistantReply,
        metadata: {
          skillCode: skillResult.skillCode,
          skillRunId,
          artifacts: []
        },
        createdAt: new Date().toISOString()
      });
      const persistedArtifacts = await createArtifacts({
        conversationId: session.id,
        messageId: assistantMessage.id,
        skillRunId,
        skillCode: skillResult.skillCode,
        artifacts: skillResult.artifacts || []
      });
      const assistantMetadata = {
        skillCode: skillResult.skillCode,
        skillRunId,
        artifacts: persistedArtifacts
      };
      await updateMessageMetadata(assistantMessage.id, assistantMetadata);
      await updateSkillRun(skillRunId, {
        assistantMessageId: assistantMessage.id,
        status: skillResult.status || 'success',
        outputSummary: {
          assistant_reply: assistantReply,
          skill_status: skillResult.status,
          router_decision: routerDecision,
          artifact_count: persistedArtifacts.length,
          artifacts: persistedArtifacts.map(summarizeArtifact),
          missing_fields: skillResult.missingFields || [],
          parse_error: Boolean(skillResult.parseError)
        },
        errorMessage: null,
        latencyMs: Date.now() - startedAt
      });
      await recordAuditSafe(req, {
        username: auditUsername,
        action: 'chat.message',
        resourceType: 'conversation',
        resourceId: session.id,
        request: {
          message_length: message.length,
          function_code: template.function_code,
          router_decision: routerDecision,
          existing_session: Boolean(sessionId)
        },
        responseSummary: {
          status: skillResult.status,
          skill_code: skillResult.skillCode,
          router_source: routerDecision.source,
          router_confidence: routerDecision.confidence,
          missing_fields: skillResult.missingFields,
          parse_error: skillResult.parseError
        }
      });

      res.json({
        session_id: session.id,
        assistant_reply: assistantReply,
        status: skillResult.status,
        skill_code: skillResult.skillCode,
        router_decision: routerDecision,
        active_function: {
          function_code: template.function_code,
          function_name: template.function_name
        },
        active_permission: validatedPermission,
        artifacts: persistedArtifacts,
        missing_fields: skillResult.missingFields,
        uncertain_fields: skillResult.uncertainFields,
        parse_error: skillResult.parseError
      });
    } catch (error) {
      if (skillRunId) {
        await updateSkillRun(skillRunId, {
          status: 'failed',
          errorMessage: error.message,
          latencyMs: Date.now() - startedAt
        });
      }
      await recordAuditSafe(req, {
        username: auditUsername || req.body?.username,
        action: 'chat.message',
        resourceType: 'conversation',
        resourceId: auditSessionId || req.body?.session_id,
        status: 'error',
        request: {
          message_length: String(req.body?.message || '').length,
          function_code: req.body?.function_code
        },
        errorMessage: error.message
      });
      next(error);
    }
  });

  return router;
}
