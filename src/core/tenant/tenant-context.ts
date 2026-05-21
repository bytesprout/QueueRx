import { Request, Response, NextFunction } from 'express';

export type TenantContext = {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
};

declare global {
  namespace Express {
    interface Request {
      tenantContext?: TenantContext;
      user?: {
        userId: string;
        role: string;
        tenantId: string;
        hospitalId: string;
        branchId?: string;
      };
    }
  }
}

export function tenantContextMiddleware(req: Request, res: Response, next: NextFunction): void {
  const tenantId = req.header('x-tenant-id');
  const hospitalId = req.header('x-hospital-id');
  const branchId = req.header('x-branch-id') ?? undefined;

  if (!tenantId || !hospitalId) {
    res.status(400).json({
      error: 'Missing tenant context headers: x-tenant-id and x-hospital-id are required',
    });
    return;
  }

  req.tenantContext = { tenantId, hospitalId, branchId };
  next();
}
