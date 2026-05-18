import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  createDepartment,
  listDepartments,
  getDepartment,
  updateDepartment,
  deleteDepartment,
  createCounter,
  listCounters,
  updateCounter,
  deleteCounter,
} from './hospital.service';

const deptCreateSchema = z.object({
  name: z.string().min(1),
  branchId: z.string().uuid().optional(),
});
const deptUpdateSchema = z.object({ name: z.string().min(1).optional() });

const counterCreateSchema = z.object({
  name: z.string().min(1),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  queueId: z.string().optional(),
});
const counterUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  queueId: z.string().optional(),
  currentStaffId: z.string().optional(),
});

// ── Departments ───────────────────────────────────────────────────────────────

export const departmentRouter = Router();

departmentRouter.post('/', authorize('branch:manage'), (req, res) => {
  const parsed = deptCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createDepartment({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

departmentRouter.get('/', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listDepartments(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

departmentRouter.get('/:id', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(getDepartment(String(req.params.id), req.tenantContext.tenantId));
  } catch (e) { handleAppError(e, res); }
});

departmentRouter.patch('/:id', authorize('branch:manage'), (req, res) => {
  const parsed = deptUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(updateDepartment(String(req.params.id), req.tenantContext.tenantId, parsed.data));
  } catch (e) { handleAppError(e, res); }
});

departmentRouter.delete('/:id', authorize('branch:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deleteDepartment(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Counters ──────────────────────────────────────────────────────────────────

export const counterRouter = Router();

counterRouter.post('/', authorize('branch:manage'), (req, res) => {
  const parsed = counterCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createCounter({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

counterRouter.get('/', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  res.status(200).json(listCounters(req.tenantContext.tenantId, req.tenantContext.hospitalId));
});

counterRouter.patch('/:id', authorize('branch:manage'), (req, res) => {
  const parsed = counterUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(updateCounter(String(req.params.id), req.tenantContext.tenantId, parsed.data));
  } catch (e) { handleAppError(e, res); }
});

counterRouter.delete('/:id', authorize('branch:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { deleteCounter(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});
