import cors from 'cors';
import express from 'express';
import { createAdminRoutes } from './routes/adminRoutes.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createChatRoutes } from './routes/chatRoutes.js';
import { createConversationRoutes } from './routes/conversationRoutes.js';
import { createFunctionRoutes } from './routes/functionRoutes.js';
import { createMarketingCalculationRoutes } from './routes/marketingCalculationRoutes.js';
import { createPermissionRoutes } from './routes/permissionRoutes.js';
import { createProductRoutes } from './routes/productRoutes.js';
import { createSessionRoutes } from './routes/sessionRoutes.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  app.use(createAuthRoutes());
  app.use(createProductRoutes());
  app.use(createPermissionRoutes());
  app.use(createFunctionRoutes());
  app.use(createMarketingCalculationRoutes());
  app.use(createAdminRoutes());
  app.use(createConversationRoutes());
  app.use(createSessionRoutes());
  app.use(createChatRoutes());

  app.use((error, req, res, next) => {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({
      error: error.message || 'Server error.',
      details: error.details
    });
  });

  return app;
}
