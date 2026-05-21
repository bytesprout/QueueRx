import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../../core/auth/jwt';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.header('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing bearer token' });
    return;
  }

  try {
    const token = authHeader.slice('Bearer '.length);
    req.user = verifyAccessToken(token);

    if (req.tenantContext && req.user.tenantId !== req.tenantContext.tenantId) {
      res.status(403).json({ error: 'Cross-tenant access denied' });
      return;
    }

    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}
