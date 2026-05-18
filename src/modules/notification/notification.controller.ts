import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  createNotification,
  listNotifications,
  type NotificationChannel,
  type NotificationStatus,
} from './notification.service';

const sendSchema = z.object({
  channel: z.enum(['SMS', 'EMAIL', 'WHATSAPP', 'PUSH'] as [NotificationChannel, ...NotificationChannel[]]),
  recipient: z.string().min(1),
  subject: z.string().optional(),
  payload: z.record(z.string(), z.unknown()),
  scheduledAt: z.string().datetime().optional(),
});

export const notificationRouter = Router();

notificationRouter.post('/send', authorize('queue:manage'), (req, res) => {
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    const notification = createNotification({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      ...parsed.data,
      payload: parsed.data.payload as Record<string, unknown>,
      scheduledAt: parsed.data.scheduledAt ? new Date(parsed.data.scheduledAt) : undefined,
    });
    res.status(202).json(notification);
  } catch (e) { handleAppError(e, res); }
});

notificationRouter.get('/', authorize('queue:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const { status, channel } = req.query as { status?: string; channel?: string };
  res.status(200).json(
    listNotifications(
      req.tenantContext.tenantId,
      req.tenantContext.hospitalId,
      status as NotificationStatus | undefined,
      channel as NotificationChannel | undefined,
    ),
  );
});
