import { Router } from 'express';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  computeWaitTimeStats,
  computeQueueStats,
  computeThroughput,
  computePharmacyStats,
  estimateWaitTime,
} from './analytics.service';

export const analyticsRouter = Router();

analyticsRouter.get('/wait-times', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    const { queueId } = req.query as { queueId?: string };
    res.status(200).json(
      await computeWaitTimeStats(req.tenantContext.tenantId, req.tenantContext.hospitalId, queueId),
    );
  } catch (e) { handleAppError(e, res); }
});

analyticsRouter.get('/queue-stats', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(
      await computeQueueStats(req.tenantContext.tenantId, req.tenantContext.hospitalId),
    );
  } catch (e) { handleAppError(e, res); }
});

analyticsRouter.get('/throughput', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    const hours = Number(req.query.hours ?? 24);
    res.status(200).json(
      await computeThroughput(req.tenantContext.tenantId, req.tenantContext.hospitalId, hours),
    );
  } catch (e) { handleAppError(e, res); }
});

analyticsRouter.get('/pharmacy-stats', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(
      await computePharmacyStats(req.tenantContext.tenantId, req.tenantContext.hospitalId),
    );
  } catch (e) { handleAppError(e, res); }
});

analyticsRouter.get('/estimate-wait', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    const { queueId } = req.query as { queueId?: string };
    res.status(200).json({
      estimatedWaitMs: await estimateWaitTime(
        req.tenantContext.tenantId,
        req.tenantContext.hospitalId,
        queueId,
      ),
    });
  } catch (e) { handleAppError(e, res); }
});
