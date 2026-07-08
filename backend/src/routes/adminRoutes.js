import { Router } from 'express';
import { listAiCallLogs, listAuditLogs } from '../db/logRepository.js';
import { assertPermissionAdmin } from '../db/permissionsRepository.js';
import { listAllSessions } from '../sessions/sessionStore.js';
import { listSkillRuns } from '../capabilities/skillRunRepository.js';

export function createAdminRoutes() {
  const router = Router();

  router.get('/api/admin/conversations', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.query.admin);
      res.json({ conversations: await listAllSessions({ limit: req.query.limit }) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/admin/audit-logs', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.query.admin);
      res.json({ logs: await listAuditLogs({ limit: req.query.limit }) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/admin/ai-call-logs', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.query.admin);
      res.json({ logs: await listAiCallLogs({ limit: req.query.limit }) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/admin/skill-runs', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.query.admin);
      res.json({
        skill_runs: await listSkillRuns({
          limit: req.query.limit,
          skillCode: String(req.query.skill_code || '').trim()
        })
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
