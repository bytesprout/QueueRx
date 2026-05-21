import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  createPharmacyToken,
  listPharmacyQueue,
  updatePharmacyStatus,
  type PharmacyStatus,
} from './pharmacy.service';

const createSchema = z.object({
  tokenId: z.string().min(1),
  patientId: z.string().optional(),
  prescriptionNotes: z.string().optional(),
});

const statusSchema = z.object({
  status: z.enum(['PENDING', 'PREPARING', 'READY', 'DISPENSED', 'CANCELLED'] as [PharmacyStatus, ...PharmacyStatus[]]),
  counterId: z.string().optional(),
});

export const pharmacyRouter = Router();

pharmacyRouter.post('/tokens', authorize('pharmacy:prepare'), async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(await createPharmacyToken({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

pharmacyRouter.get('/tokens', authorize('queue:read'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    const { status } = req.query as { status?: string };
    res.status(200).json(
      await listPharmacyQueue(
        req.tenantContext.tenantId,
        req.tenantContext.hospitalId,
        status as PharmacyStatus | undefined,
      ),
    );
  } catch (e) { handleAppError(e, res); }
});

pharmacyRouter.patch('/tokens/:id/status', authorize('pharmacy:prepare'), async (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(
      await updatePharmacyStatus(
        String(req.params.id),
        req.tenantContext.tenantId,
        parsed.data.status,
        { counterId: parsed.data.counterId },
      ),
    );
  } catch (e) { handleAppError(e, res); }
});
