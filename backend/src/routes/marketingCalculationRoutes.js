import { Router } from 'express';
import { createArtifacts } from '../artifacts/artifactRepository.js';
import { createSkillRun, updateSkillRun } from '../capabilities/skillRunRepository.js';
import { validateActivePermission } from '../db/permissionsRepository.js';
import { validateForm } from '../forms/formValidator.js';
import { getFunctionTemplate } from '../functions/functionTemplates.js';
import { recordAuditSafe } from '../middleware/audit.js';
import { appendMessage, getOrCreateSession, updateMessageMetadata } from '../sessions/sessionStore.js';

const CAPABILITY_CODE = 'marketing_calculation';
const USER_MESSAGE = '\u653f\u7b56\u6d4b\u7b97';
const ASSISTANT_REPLY =
  '\u8bf7\u586b\u5199\u653f\u7b56\u6d4b\u7b97\u4fe1\u606f\uff0c\u5b8c\u6210\u540e\u70b9\u51fb\u201c\u5f00\u59cb\u6d4b\u7b97\u201d\u3002';

function createMainRecord(groupId) {
  return {
    productName: '',
    type: '\u642d\u8d60\u4e2d\u7684\u4e3b\u552e\u5356\u4ea7\u54c1',
    quantity: '',
    unit: '\u4ef6',
    price: null,
    groupId,
    needsConfirmation: false,
    note: ''
  };
}

function createGiftRecord(groupId) {
  return {
    productName: '',
    type: '\u642d\u8d60\u4e2d\u7684\u8d60\u54c1\u4ea7\u54c1',
    quantity: '',
    unit: '\u4ef6',
    price: null,
    groupId,
    needsConfirmation: false,
    note: ''
  };
}

function createBlankCalculationForm() {
  const groupId = 'group_1';
  return {
    records: [createMainRecord(groupId), createGiftRecord(groupId)]
  };
}

export function createMarketingCalculationRoutes() {
  const router = Router();

  router.post('/api/marketing-calculation/draft', async (req, res, next) => {
    let skillRunId = null;
    const startedAt = Date.now();
    try {
      const username = String(req.body?.username || '').trim();
      if (!username) {
        return res.status(400).json({ error: 'username is required.' });
      }

      const activePermission = await validateActivePermission(username, req.body?.active_permission);
      const template = getFunctionTemplate(CAPABILITY_CODE);
      const session = await getOrCreateSession({
        sessionId: req.body?.session_id,
        username,
        activePermission,
        activeFunction: {
          function_code: template.function_code,
          function_name: template.function_name
        }
      });

      const userMessage = await appendMessage(session.id, {
        role: 'user',
        content: USER_MESSAGE,
        createdAt: new Date().toISOString()
      });
      const skillRun = await createSkillRun({
        conversationId: session.id,
        userMessageId: userMessage.id,
        skillCode: CAPABILITY_CODE,
        input: {
          source: 'composer_quick_action',
          function_code: CAPABILITY_CODE
        }
      });
      skillRunId = skillRun.id;

      const formData = createBlankCalculationForm();
      const validation = validateForm(CAPABILITY_CODE, formData);
      const assistantMessage = await appendMessage(session.id, {
        role: 'assistant',
        content: ASSISTANT_REPLY,
        metadata: {
          skillCode: CAPABILITY_CODE,
          skillRunId,
          artifacts: []
        },
        createdAt: new Date().toISOString()
      });
      const artifacts = await createArtifacts({
        conversationId: session.id,
        messageId: assistantMessage.id,
        skillRunId,
        skillCode: CAPABILITY_CODE,
        artifacts: [
          {
            type: 'marketing_calculation_table',
            title: 'Marketing calculation draft',
            status: validation.status,
            payload: formData,
            result: null,
            metadata: {
              missingFields: validation.missingFields,
              uncertainFields: [],
              productResolutions: []
            }
          }
        ]
      });
      const assistantMetadata = {
        skillCode: CAPABILITY_CODE,
        skillRunId,
        artifacts
      };
      await updateMessageMetadata(assistantMessage.id, assistantMetadata);
      await updateSkillRun(skillRunId, {
        assistantMessageId: assistantMessage.id,
        status: validation.status,
        outputSummary: {
          assistant_reply: ASSISTANT_REPLY,
          skill_status: validation.status,
          artifact_count: artifacts.length,
          missing_fields: validation.missingFields,
          source: 'composer_quick_action'
        },
        errorMessage: null,
        latencyMs: Date.now() - startedAt
      });
      await recordAuditSafe(req, {
        username,
        action: 'marketing_calculation.draft',
        resourceType: 'conversation',
        resourceId: session.id,
        request: {
          existing_session: Boolean(req.body?.session_id)
        },
        responseSummary: {
          status: validation.status,
          artifact_count: artifacts.length,
          missing_fields: validation.missingFields
        }
      });

      res.json({
        session_id: session.id,
        assistant_reply: ASSISTANT_REPLY,
        status: validation.status,
        skill_code: CAPABILITY_CODE,
        active_function: {
          function_code: template.function_code,
          function_name: template.function_name
        },
        active_permission: activePermission,
        user_message: userMessage,
        assistant_message: {
          ...assistantMessage,
          metadata: assistantMetadata
        },
        artifacts,
        missing_fields: validation.missingFields
      });
    } catch (error) {
      if (skillRunId) {
        await updateSkillRun(skillRunId, {
          status: 'failed',
          errorMessage: error.message,
          latencyMs: Date.now() - startedAt
        });
      }
      next(error);
    }
  });

  return router;
}
