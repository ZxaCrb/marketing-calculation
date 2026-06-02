import cors from 'cors';
import express from 'express';
import { fillFormWithAgent } from './agents/formFillerAgent.js';
import { calculateMarketingScenario } from './calculations/marketingCalculator.js';
import { config } from './config.js';
import {
  assertPermissionAdmin,
  getUserPermissions,
  listPermissionUsers,
  listUsers,
  saveUserBusinessPermissions,
  validateActivePermission
} from './db/permissionsRepository.js';
import {
  listCalculationBusinessDepartments,
  lookupCalculationDataForForm,
  suggestCalculationProducts
} from './db/productRepository.js';
import { mergeFormData } from './forms/formMerger.js';
import { validateForm } from './forms/formValidator.js';
import { getFunctionTemplate, listFunctionTemplates } from './functions/functionTemplates.js';
import { inferFunctionCode } from './functions/functionRouter.js';
import { getOrCreateSession, getSession, updateSession } from './sessions/sessionStore.js';

const app = express();

app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '1mb' }));

async function lookupCalculationDataSafe({ formData, activePermission }) {
  try {
    if (activePermission && !activePermission.has_data_access) {
      return {
        source_table: config.productDataTable,
        results: [],
        warning: '当前测试用户无业务部权限，未返回测算数据。'
      };
    }
    const calculationData = await lookupCalculationDataForForm({ formData, activePermission });
    return {
      ...calculationData,
      marketing_calculation: calculateMarketingScenario({ formData, calculationData })
    };
  } catch (error) {
    return {
      source_table: config.productDataTable,
      results: [],
      error: error.message
    };
  }
}

function markFormRecordsConfirmed(formData = {}) {
  if (!Array.isArray(formData.records)) return formData;
  return {
    ...formData,
    records: formData.records.map((record) => ({
      ...record,
      needsConfirmation: false
    }))
  };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/users', async (req, res, next) => {
  try {
    res.json({ users: await listUsers() });
  } catch (error) {
    next(error);
  }
});

app.get('/api/users/:username/permissions', async (req, res, next) => {
  try {
    const permissions = await getUserPermissions(req.params.username);
    res.json({ permissions });
  } catch (error) {
    next(error);
  }
});

app.post('/api/auth/test-login', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim();
    if (!username) {
      return res.status(400).json({ error: 'username is required.' });
    }
    const permissions = await getUserPermissions(username);
    res.json({
      username: username.toLowerCase(),
      permissions,
      user: permissions[0]
        ? {
            username: permissions[0].username,
            display_name: permissions[0].display_name,
            employee_id: permissions[0].employee_id,
            employee_department_name: permissions[0].employee_department_name,
            job_title: permissions[0].job_title,
            is_admin: permissions[0].is_admin
          }
        : null
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/business-departments', async (req, res, next) => {
  try {
    res.json({ business_departments: await listCalculationBusinessDepartments() });
  } catch (error) {
    next(error);
  }
});

app.post('/api/product-suggestions', async (req, res, next) => {
  try {
    const username = String(req.body?.username || '').trim();
    const query = String(req.body?.query || '').trim();
    if (!username) {
      return res.status(400).json({ error: 'username is required.' });
    }
    const activePermission = await validateActivePermission(username, req.body?.active_permission);
    const suggestions = await suggestCalculationProducts({
      keyword: query,
      activePermission,
      limit: 8
    });
    res.json({
      suggestions,
      active_permission: activePermission
    });
  } catch (error) {
    next(error);
  }
});

app.get('/api/permission-users', async (req, res, next) => {
  try {
    assertPermissionAdmin(req.query.admin);
    res.json({ users: await listPermissionUsers() });
  } catch (error) {
    next(error);
  }
});

app.put('/api/permission-users/:ldap/permissions', async (req, res, next) => {
  try {
    assertPermissionAdmin(req.body?.admin);
    const result = await saveUserBusinessPermissions({
      ldap: req.params.ldap,
      businessDepartments: req.body?.permissions || [],
      updatedBy: req.body?.admin
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.get('/api/functions', (req, res) => {
  res.json({ functions: listFunctionTemplates() });
});

app.get('/api/sessions/:sessionId', (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }
  res.json({ session });
});

app.patch('/api/sessions/:sessionId/form', async (req, res) => {
  const session = getSession(req.params.sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Session not found.' });
  }

  const formData = req.body?.form_data;
  if (!formData || typeof formData !== 'object') {
    return res.status(400).json({ error: 'form_data is required.' });
  }

  const functionCode = session.activeFunction?.function_code || 'marketing_calculation';
  const validation = validateForm(functionCode, formData);
  const activePermission = await validateActivePermission(session.username, session.activePermission);
  const calculationData = await lookupCalculationDataSafe({
    formData,
    activePermission
  });
  const nextSession = updateSession(session.id, {
    activePermission,
    formData,
    formStatus: validation.status,
    calculationData
  });

  res.json({
    session_id: nextSession.id,
    status: nextSession.formStatus,
    form_data: nextSession.formData,
    calculation_data: calculationData,
    missing_fields: validation.missingFields
  });
});

app.post('/api/sessions/:sessionId/confirm', async (req, res) => {
  const currentSession = getSession(req.params.sessionId);
  if (!currentSession) {
    return res.status(404).json({ error: 'Session not found.' });
  }
  const submittedFormData = req.body?.form_data;
  const rawFormData = submittedFormData && typeof submittedFormData === 'object' ? submittedFormData : currentSession.formData;
  const formData = markFormRecordsConfirmed(rawFormData);
  const functionCode = currentSession.activeFunction?.function_code || 'marketing_calculation';
  const validation = validateForm(functionCode, formData);
  const activePermission = await validateActivePermission(
    currentSession.username,
    req.body?.active_permission || currentSession.activePermission
  );
  const calculationData = await lookupCalculationDataSafe({
    formData,
    activePermission
  });
  const session = updateSession(req.params.sessionId, {
    activePermission,
    formData,
    formStatus: validation.missingFields.length ? 'clarifying' : 'confirmed',
    calculationData
  });
  res.json({
    session_id: session.id,
    status: session.formStatus,
    assistant_reply: '信息已确认。下一步可以进入产品确认、查库或测算流程。',
    form_data: session.formData,
    calculation_data: calculationData,
    missing_fields: validation.missingFields
  });
});

app.post('/api/chat', async (req, res, next) => {
  try {
    const {
      session_id: sessionId,
      username,
      active_permission: activePermission,
      function_code: requestedFunctionCode,
      message
    } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message is required.' });
    }

    const validatedPermission = await validateActivePermission(username, activePermission);
    const functionCode = requestedFunctionCode || inferFunctionCode(message);
    const template = getFunctionTemplate(functionCode);
    const session = getOrCreateSession({
      sessionId,
      username,
      activePermission: validatedPermission,
      activeFunction: {
        function_code: template.function_code,
        function_name: template.function_name
      }
    });

    session.messages.push({ role: 'user', content: message, createdAt: new Date().toISOString() });

    const agentResult = await fillFormWithAgent({ session, template, message });
    const nextFormData = mergeFormData(session.formData, agentResult.formPatch);
    const validation = validateForm(template.function_code, nextFormData);
    const missingFields = [...new Set([...(agentResult.missingFields || []), ...validation.missingFields])];
    const status = missingFields.length ? 'clarifying' : agentResult.status === 'confirming' ? 'confirming' : validation.status;
    const calculationData = await lookupCalculationDataSafe({
      formData: nextFormData,
      activePermission: session.activePermission
    });

    const assistantReply =
      status === 'confirming' && !agentResult.parseError
        ? agentResult.assistantReply || '我已经整理好一版测算信息，请你看一下有没有需要修改的地方。'
        : agentResult.assistantReply;

    session.messages.push({ role: 'assistant', content: assistantReply, createdAt: new Date().toISOString() });
    updateSession(session.id, {
      formData: nextFormData,
      formStatus: status,
      calculationData,
      messages: session.messages
    });

    res.json({
      session_id: session.id,
      assistant_reply: assistantReply,
      status,
      active_function: session.activeFunction,
      active_permission: validatedPermission,
      form_data: nextFormData,
      calculation_data: calculationData,
      missing_fields: missingFields,
      uncertain_fields: agentResult.uncertainFields,
      parse_error: agentResult.parseError
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, req, res, next) => {
  const statusCode = error.statusCode || 500;
  res.status(statusCode).json({
    error: error.message || 'Server error.',
    details: error.details
  });
});

app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`);
});
