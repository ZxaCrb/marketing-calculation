import { Router } from 'express';
import { getArtifact, updateArtifact } from '../artifacts/artifactRepository.js';
import { assertPermissionAdmin, validateActivePermission } from '../db/permissionsRepository.js';
import { validateForm } from '../forms/formValidator.js';
import { recordAuditSafe } from '../middleware/audit.js';
import {
  hasPendingProductResolution,
  lookupCalculationDataSafe,
  markFormRecordsConfirmed
} from '../services/calculationDataService.js';
import { getSession } from '../sessions/sessionStore.js';

export function createSessionRoutes() {
  const router = Router();

  async function assertArtifactAccess(req, artifact) {
    const session = await getSession(artifact.conversationId);
    if (!session) {
      const error = new Error('Session not found.');
      error.statusCode = 404;
      throw error;
    }

    const admin = String(req.body?.admin || req.query?.admin || '').trim();
    if (admin) {
      assertPermissionAdmin(admin);
      return session;
    }

    const username = String(req.body?.username || req.query?.username || '').trim().toLowerCase();
    if (!username) {
      const error = new Error('username is required.');
      error.statusCode = 400;
      throw error;
    }
    if (session.username !== username) {
      const error = new Error('Cannot access another user artifact.');
      error.statusCode = 403;
      throw error;
    }

    return session;
  }

  async function sendDeprecatedSessionEndpoint(req, res, action, replacement) {
    await recordAuditSafe(req, {
      username: null,
      action,
      resourceType: 'conversation',
      resourceId: req.params.sessionId,
      request: { deprecated: true },
      responseSummary: { replacement }
    });
    res.set('Deprecation', 'true');
    return res.status(410).json({
      error: 'This session-level table endpoint is deprecated. Use artifact-level endpoints.',
      deprecated: true,
      replacement
    });
  }

  router.get('/api/sessions/:sessionId', async (req, res, next) => {
    try {
      const session = await getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: 'Session not found.' });
      }
      res.json({ session });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/api/sessions/:sessionId/form', async (req, res, next) => {
    try {
      await sendDeprecatedSessionEndpoint(
        req,
        res,
        'session.form.deprecated',
        'PATCH /api/artifacts/:artifactId'
      );
    } catch (error) {
      next(error);
    }
  });

  router.post('/api/sessions/:sessionId/confirm', async (req, res, next) => {
    try {
      await sendDeprecatedSessionEndpoint(
        req,
        res,
        'session.confirm.deprecated',
        'POST /api/artifacts/:artifactId/confirm'
      );
    } catch (error) {
      next(error);
    }
  });

  router.patch('/api/artifacts/:artifactId', async (req, res, next) => {
    try {
      const artifact = await getArtifact(req.params.artifactId);
      if (!artifact) {
        return res.status(404).json({ error: 'Artifact not found.' });
      }
      await assertArtifactAccess(req, artifact);

      const formData = req.body?.payload;
      if (!formData || typeof formData !== 'object') {
        return res.status(400).json({ error: 'payload is required.' });
      }

      const validation = validateForm('marketing_calculation', formData);
      const productResolutions = Array.isArray(formData.productResolutions)
        ? formData.productResolutions
        : artifact.metadata?.productResolutions || [];
      const hasPendingProduct = productResolutions.some(
        (resolution) => String(resolution?.status || '') === 'needs_confirmation'
      );
      const updatedArtifact = await updateArtifact(artifact.id, {
        payload: formData,
        result: null,
        status: hasPendingProduct ? 'clarifying' : validation.status,
        metadata: {
          ...(artifact.metadata || {}),
          missingFields: validation.missingFields,
          productResolutions
        }
      });

      res.json({
        artifact: updatedArtifact,
        status: updatedArtifact.status,
        payload: updatedArtifact.payload,
        result: updatedArtifact.result,
        missing_fields: validation.missingFields
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/api/artifacts/:artifactId/confirm', async (req, res, next) => {
    try {
      const artifact = await getArtifact(req.params.artifactId);
      if (!artifact) {
        return res.status(404).json({ error: 'Artifact not found.' });
      }

      const session = await assertArtifactAccess(req, artifact);

      const rawFormData =
        req.body?.payload && typeof req.body.payload === 'object' ? req.body.payload : artifact.payload;
      const formData = markFormRecordsConfirmed(rawFormData);
      const validation = validateForm('marketing_calculation', formData);
      const activePermission = await validateActivePermission(
        session.username,
        req.body?.active_permission || session.activePermission
      );
      const calculationData = await lookupCalculationDataSafe({
        formData,
        activePermission
      });
      const resolvedFormData = calculationData.resolved_form_data || formData;
      const status =
        validation.missingFields.length || hasPendingProductResolution(calculationData) ? 'clarifying' : 'confirmed';
      const productResolutions = Array.isArray(resolvedFormData.productResolutions)
        ? resolvedFormData.productResolutions
        : calculationData.product_resolutions || artifact.metadata?.productResolutions || [];
      const updatedArtifact = await updateArtifact(artifact.id, {
        payload: resolvedFormData,
        result: calculationData,
        status,
        metadata: {
          ...(artifact.metadata || {}),
          missingFields: validation.missingFields,
          productResolutions
        }
      });

      res.json({
        artifact: updatedArtifact,
        status,
        payload: updatedArtifact.payload,
        result: updatedArtifact.result,
        missing_fields: validation.missingFields
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
