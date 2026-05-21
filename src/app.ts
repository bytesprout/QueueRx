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
import { adminRouter, hospitalRouter, branchRouter, usersRouter } from './modules/tenant/tenant.controller';
import { departmentRouter, counterRouter } from './modules/hospital/hospital.controller';
import { patientRouter, appointmentRouter } from './modules/patient/patient.controller';
import { pharmacyRouter } from './modules/pharmacy/pharmacy.controller';
import { analyticsRouter } from './modules/analytics/analytics.controller';
import { signageRouter, signagePublicRouter } from './modules/signage/signage.controller';
import { notificationRouter } from './modules/notification/notification.controller';
import { syncRouter } from './modules/sync/sync.controller';
import { openApiDocument } from './docs/openapi';
import { getPrismaClient } from './core/db/prisma';

export function createApp() {
  const app = express();
  const allowedOrigins = new Set(
    env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Trust Nginx reverse proxy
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

  // ── Public / no-auth routes ────────────────────────────────────────────────
  app.get('/health', async (_req, res) => {
    try {
      await getPrismaClient().$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', db: 'ok' });
    } catch {
      res.status(503).json({ status: 'degraded', db: 'unreachable' });
    }
  });

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.status(200).json(openApiDocument);
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/display', displayRouter);
  app.use('/api/v1/signage', signagePublicRouter);

  // ── Admin routes (auth only, no tenant context required) ───────────────────
  app.use('/api/v1/admin', authMiddleware, adminRouter);

  // ── Tenant-scoped authenticated routes ────────────────────────────────────
  app.use('/api/v1', tenantContextMiddleware, authMiddleware);

  app.use('/api/v1/queue', queueRouter);
  app.use('/api/v1/hospitals', hospitalRouter);
  app.use('/api/v1/branches', branchRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/departments', departmentRouter);
  app.use('/api/v1/counters', counterRouter);
  app.use('/api/v1/patients', patientRouter);
  app.use('/api/v1/appointments', appointmentRouter);
  app.use('/api/v1/pharmacy', pharmacyRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/signage', signageRouter);
  app.use('/api/v1/notifications', notificationRouter);
  app.use('/api/v1/sync', syncRouter);

  return app;
}
