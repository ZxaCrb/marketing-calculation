import { Router } from 'express';
import { assertPermissionAdmin } from '../db/permissionsRepository.js';
import { getSession, listUserSessions } from '../sessions/sessionStore.js';

export function createConversationRoutes() {
  const router = Router();

  router.get('/api/conversations', async (req, res, next) => {
    try {
      const username = String(req.query.username || '').trim();
      if (!username) {
        return res.status(400).json({ error: 'username is required.' });
      }
      res.json({ conversations: await listUserSessions({ username, limit: req.query.limit }) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/conversations/:sessionId', async (req, res, next) => {
    try {
      const session = await getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: 'Session not found.' });
      }

      const admin = String(req.query.admin || '').trim();
      if (admin) {
        assertPermissionAdmin(admin);
        return res.json({ session });
      }

      const username = String(req.query.username || '').trim().toLowerCase();
      if (!username) {
        return res.status(400).json({ error: 'username is required.' });
      }
      if (session.username !== username) {
        return res.status(403).json({ error: 'Cannot access another user session.' });
      }

      res.json({ session });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
