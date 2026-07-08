import { Router } from 'express';
import { validateActivePermission } from '../db/permissionsRepository.js';
import {
  listCalculationBusinessDepartments,
  suggestCalculationProducts
} from '../db/productRepository.js';

export function normalizeSuggestionQuery(req = {}) {
  return String(req.body?.query ?? req.query?.q ?? req.query?.query ?? '').trim();
}

export function createProductRoutes() {
  const router = Router();

  router.get('/api/business-departments', async (req, res, next) => {
    try {
      res.json({ business_departments: await listCalculationBusinessDepartments() });
    } catch (error) {
      next(error);
    }
  });

  router.post('/api/product-suggestions', async (req, res, next) => {
    try {
      const username = String(req.body?.username || '').trim();
      if (!username) return res.status(400).json({ error: 'username is required.' });

      const query = normalizeSuggestionQuery(req);
      if (query.length < 2) return res.json({ suggestions: [] });

      const activePermission = await validateActivePermission(username, req.body?.active_permission);
      const suggestions = await suggestCalculationProducts({
        keyword: query,
        activePermission,
        limit: 10
      });
      return res.json({ suggestions });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}
