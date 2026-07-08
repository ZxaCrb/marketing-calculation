import { Router } from 'express';
import { getUserPermissions, listUsers } from '../db/permissionsRepository.js';

export function createAuthRoutes() {
  const router = Router();

  router.get('/api/users', async (req, res, next) => {
    try {
      res.json({ users: await listUsers() });
    } catch (error) {
      next(error);
    }
  });

  router.get('/api/users/:username/permissions', async (req, res, next) => {
    try {
      const permissions = await getUserPermissions(req.params.username);
      res.json({ permissions });
    } catch (error) {
      next(error);
    }
  });

  router.post('/api/auth/test-login', async (req, res, next) => {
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

  return router;
}
