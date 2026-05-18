import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { TOKEN_STATES } from '../../core/queue/token-lifecycle';
import { createToken, listTokens, transitionToken } from './queue.service';

const createSchema = z.object({
  tokenId: z.string().min(1),
});

const transitionSchema = z.object({
  nextState: z.enum(TOKEN_STATES),
});

export const queueRouter = Router();

queueRouter.post('/tokens', authorize('token:create'), (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }

  const token = createToken({
    tokenId: parsed.data.tokenId,
    tenantId: req.tenantContext.tenantId,
    hospitalId: req.tenantContext.hospitalId,
    branchId: req.tenantContext.branchId,
  });

  res.status(201).json(token);
});

queueRouter.patch('/tokens/:tokenId/state', authorize('queue:manage'), (req, res) => {
  const parsed = transitionSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }

  try {
    const token = transitionToken({
      tokenId: String(req.params.tokenId),
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      nextState: parsed.data.nextState,
    });

    res.status(200).json(token);
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
});

queueRouter.get('/tokens', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) {
    res.status(400).json({ error: 'Missing tenant context' });
    return;
  }

  const tokens = listTokens(req.tenantContext.tenantId, req.tenantContext.hospitalId);
  res.status(200).json(tokens);
});
