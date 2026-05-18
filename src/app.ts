import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { logger } from './core/logging/logger';
import { env } from './config/env';
import { tenantContextMiddleware } from './core/tenant/tenant-context';
import { authRouter } from './modules/auth/auth.controller';
import { authMiddleware } from './modules/auth/auth.middleware';
import { queueRouter } from './modules/queue/queue.controller';
import { displayRouter } from './modules/display/display.sse';
import { openApiDocument } from './docs/openapi';

export function createApp() {
  const app = express();
  const allowedOrigins = new Set(
    env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(pinoHttp({ logger }));

  app.use(
    '/api/',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 500,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.status(200).json(openApiDocument);
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/display', displayRouter);

  app.use('/api/v1', tenantContextMiddleware, authMiddleware);
  app.use('/api/v1/queue', queueRouter);

  return app;
}
