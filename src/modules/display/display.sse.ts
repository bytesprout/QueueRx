import { Router } from 'express';
import { queueEvents, listTokens } from '../queue/queue.service';
import type { TokenState } from '../../core/queue/token-lifecycle';

export const displayRouter = Router();

displayRouter.get('/queue-stream', (req, res) => {
  const tenantId = req.header('x-tenant-id');
  const hospitalId = req.header('x-hospital-id');

  if (!tenantId || !hospitalId) {
    res.status(400).json({ error: 'Missing tenant context headers' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendState = (payload: unknown): void => {
    res.write(`event: queue:update\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  listTokens(tenantId, hospitalId).then((tokens) => sendState({ tokens })).catch(() => sendState({ tokens: [] }));

  const onUpdate = (token: {
    tenantId: string;
    hospitalId: string;
    id: string;
    state: TokenState;
  }): void => {
    if (token.tenantId !== tenantId || token.hospitalId !== hospitalId) {
      return;
    }
    sendState({ token });
  };

  queueEvents.on('queue:update', onUpdate);

  req.on('close', () => {
    queueEvents.off('queue:update', onUpdate);
  });
});
