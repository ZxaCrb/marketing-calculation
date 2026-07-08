import { Router } from 'express';
import {
  assertPermissionAdmin,
  listPermissionUsers,
  saveUserBusinessPermissions
} from '../db/permissionsRepository.js';
import { recordAuditSafe } from '../middleware/audit.js';

export function createPermissionRoutes() {
  const router = Router();

  router.get('/api/permission-users', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.query.admin);
      res.json({ users: await listPermissionUsers() });
    } catch (error) {
      next(error);
    }
  });

  router.put('/api/permission-users/:ldap/permissions', async (req, res, next) => {
    try {
      assertPermissionAdmin(req.body?.admin);
      const result = await saveUserBusinessPermissions({
        ldap: req.params.ldap,
        businessDepartments: req.body?.permissions || [],
        updatedBy: req.body?.admin
      });
      await recordAuditSafe(req, {
        username: req.body?.admin,
        action: 'permission.update',
        resourceType: 'user_permission',
        resourceId: req.params.ldap,
        request: {
          ldap: req.params.ldap,
          permissions: req.body?.permissions || []
        },
        responseSummary: {
          permission_count: result.permissions?.length || 0
        }
      });
      res.json(result);
    } catch (error) {
      await recordAuditSafe(req, {
        username: req.body?.admin,
        action: 'permission.update',
        resourceType: 'user_permission',
        resourceId: req.params.ldap,
        status: 'error',
        request: {
          ldap: req.params.ldap,
          permissions: req.body?.permissions || []
        },
        errorMessage: error.message
      });
      next(error);
    }
  });

  return router;
}
