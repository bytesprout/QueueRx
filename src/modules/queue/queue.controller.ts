import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import { TOKEN_STATES } from '../../core/queue/token-lifecycle';
import { createToken, listTokens, transitionToken, assignCounter } from './queue.service';

const createSchema = z.object({
  tokenId: z.string().min(1),
  queueId: z.string().optional(),
  patientId: z.string().optional(),
  priority: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']).optional(),
});

const transitionSchema = z.object({
  nextState: z.enum(TOKEN_STATES),
  counterId: z.string().optional(),
});

const counterAssignSchema = z.object({
  counterId: z.string().min(1),
});

export const queueRouter = Router();

queueRouter.post('/tokens', authorize('token:create'), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    const token = await createToken({
      tokenId: parsed.data.tokenId,
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      queueId: parsed.data.queueId,
      patientId: parsed.data.patientId,
      priority: parsed.data.priority,
    });
    res.status(201).json(token);
  } catch (e) { handleAppError(e, res); }
});

queueRouter.patch('/tokens/:tokenId/state', authorize('queue:manage'), async (req, res) => {
  const parsed = transitionSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    const token = await transitionToken({
      tokenId: String(req.params.tokenId),
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      nextState: parsed.data.nextState,
      counterId: parsed.data.counterId,
    });
    res.status(200).json(token);
  } catch (e) { handleAppError(e, res); }
});

queueRouter.patch('/tokens/:tokenId/counter', authorize('queue:manage'), async (req, res) => {
  const parsed = counterAssignSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    const token = await assignCounter({
      tokenId: String(req.params.tokenId),
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      counterId: parsed.data.counterId,
    });
    res.status(200).json(token);
  } catch (e) { handleAppError(e, res); }
});

queueRouter.get('/tokens', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) {
    res.status(400).json({ error: 'Missing tenant context' });
    return;
  }
  try {
    const { queueId, state } = req.query as { queueId?: string; state?: string };
    const tokens = await listTokens(
      req.tenantContext.tenantId,
      req.tenantContext.hospitalId,
      queueId,
      state as Parameters<typeof listTokens>[3],
    );
    res.status(200).json(tokens);
  } catch (e) { handleAppError(e, res); }
});
