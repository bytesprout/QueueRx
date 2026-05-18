import { NextFunction, Request, Response } from 'express';
import { hasPermission } from './permissions';

export function authorize(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    if (!hasPermission(req.user.role, permission)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    next();
  };
}
