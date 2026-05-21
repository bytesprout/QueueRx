import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  takeSnapshot,
  reconcileOperations,
  listPendingOperations,
  type SyncOperationType,
} from './sync.service';

const operationSchema = z.object({
  offlineId: z.string().min(1),
  type: z.enum([
    'TOKEN_CREATE',
    'TOKEN_TRANSITION',
    'APPOINTMENT_CREATE',
    'APPOINTMENT_STATUS',
    'PATIENT_CREATE',
  ] as [SyncOperationType, ...SyncOperationType[]]),
  data: z.record(z.string(), z.unknown()),
  clientTimestamp: z.string(),
});

const reconcileSchema = z.object({
  operations: z.array(operationSchema),
});

export const syncRouter = Router();

syncRouter.get('/snapshot', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(await takeSnapshot(req.tenantContext.tenantId, req.tenantContext.hospitalId));
  } catch (e) { handleAppError(e, res); }
});

syncRouter.post('/reconcile', authorize('queue:manage'), async (req, res) => {
  const parsed = reconcileSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    const results = await reconcileOperations(
      req.tenantContext.tenantId,
      req.tenantContext.hospitalId,
      parsed.data.operations as Parameters<typeof reconcileOperations>[2],
    );
    res.status(200).json({ results });
  } catch (e) { handleAppError(e, res); }
});

syncRouter.get('/pending', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listPendingOperations(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});
