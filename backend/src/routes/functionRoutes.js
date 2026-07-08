import { Router } from 'express';
import { listFunctionTemplates } from '../functions/functionTemplates.js';

export function createFunctionRoutes() {
  const router = Router();

  router.get('/api/functions', (req, res) => {
    res.json({ functions: listFunctionTemplates() });
  });

  return router;
}
