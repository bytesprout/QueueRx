import { Router } from 'express';
import { authorize } from '../../core/rbac/authorize';
import {
  computeWaitTimeStats,
  computeQueueStats,
  computeThroughput,
  computePharmacyStats,
  estimateWaitTime,
} from './analytics.service';

export const analyticsRouter = Router();

analyticsRouter.get('/wait-times', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const { queueId } = req.query as { queueId?: string };
  res.status(200).json(
    computeWaitTimeStats(req.tenantContext.tenantId, req.tenantContext.hospitalId, queueId),
  );
});

analyticsRouter.get('/queue-stats', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(
    computeQueueStats(req.tenantContext.tenantId, req.tenantContext.hospitalId),
  );
});

analyticsRouter.get('/throughput', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const hours = Number(req.query.hours ?? 24);
  res.status(200).json(
    computeThroughput(req.tenantContext.tenantId, req.tenantContext.hospitalId, hours),
  );
});

analyticsRouter.get('/pharmacy-stats', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(
    computePharmacyStats(req.tenantContext.tenantId, req.tenantContext.hospitalId),
  );
});

analyticsRouter.get('/estimate-wait', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const { queueId } = req.query as { queueId?: string };
  res.status(200).json({
    estimatedWaitMs: estimateWaitTime(
      req.tenantContext.tenantId,
      req.tenantContext.hospitalId,
      queueId,
    ),
  });
});
