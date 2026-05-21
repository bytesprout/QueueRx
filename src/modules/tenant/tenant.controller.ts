import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  createTenant,
  listTenants,
  getTenant,
  updateTenant,
  deleteTenant,
  createHospital,
  listHospitals,
  getHospital,
  updateHospital,
  deleteHospital,
  createBranch,
  listBranches,
  updateBranch,
  deleteBranch,
  createUser,
  listUsers,
  deleteUser,
} from './tenant.service';

// ── Schemas ───────────────────────────────────────────────────────────────────

const tenantCreateSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/),
});
const tenantUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/).optional(),
});

const hospitalCreateSchema = z.object({
  name: z.string().min(1),
  code: z.string().min(1).max(20),
});
const hospitalUpdateSchema = z.object({ name: z.string().min(1).optional() });

const branchCreateSchema = z.object({ name: z.string().min(1) });
const branchUpdateSchema = z.object({ name: z.string().min(1).optional() });

const userCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.string().min(1),
  branchId: z.string().uuid().optional(),
});

// ── Admin router (SUPER_ADMIN, no tenant context required) ────────────────────

export const adminRouter = Router();

adminRouter.post('/tenants', authorize('*'), async (req, res) => {
  const parsed = tenantCreateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }
  try { res.status(201).json(await createTenant(parsed.data)); } catch (e) { handleAppError(e, res); }
});

adminRouter.get('/tenants', authorize('*'), async (_req, res) => {
  try { res.status(200).json(await listTenants()); } catch (e) { handleAppError(e, res); }
});

adminRouter.get('/tenants/:id', authorize('*'), async (req, res) => {
  try { res.status(200).json(await getTenant(String(req.params.id))); } catch (e) { handleAppError(e, res); }
});

adminRouter.patch('/tenants/:id', authorize('*'), async (req, res) => {
  const parsed = tenantUpdateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }
  try { res.status(200).json(await updateTenant(String(req.params.id), parsed.data)); } catch (e) { handleAppError(e, res); }
});

adminRouter.delete('/tenants/:id', authorize('*'), async (req, res) => {
  try { await deleteTenant(String(req.params.id)); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Tenant-scoped hospitals ───────────────────────────────────────────────────

export const hospitalRouter = Router();

hospitalRouter.post('/', authorize('tenant:manage'), async (req, res) => {
  const parsed = hospitalCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(await createHospital({ tenantId: req.tenantContext.tenantId, ...parsed.data }));
  } catch (e) { handleAppError(e, res); }
});

hospitalRouter.get('/', authorize('tenant:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listHospitals(req.tenantContext.tenantId)); } catch (e) { handleAppError(e, res); }
});

hospitalRouter.get('/:id', authorize('tenant:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(await getHospital(String(req.params.id), req.tenantContext.tenantId));
  } catch (e) { handleAppError(e, res); }
});

hospitalRouter.patch('/:id', authorize('tenant:manage'), async (req, res) => {
  const parsed = hospitalUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(await updateHospital(String(req.params.id), req.tenantContext.tenantId, parsed.data));
  } catch (e) { handleAppError(e, res); }
});

hospitalRouter.delete('/:id', authorize('tenant:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteHospital(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Branches ──────────────────────────────────────────────────────────────────

export const branchRouter = Router();

branchRouter.post('/', authorize('branch:manage'), async (req, res) => {
  const parsed = branchCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(await createBranch({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      name: parsed.data.name,
    }));
  } catch (e) { handleAppError(e, res); }
});

branchRouter.get('/', authorize('branch:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listBranches(req.tenantContext.tenantId, req.tenantContext.hospitalId)); } catch (e) { handleAppError(e, res); }
});

branchRouter.patch('/:id', authorize('branch:manage'), async (req, res) => {
  const parsed = branchUpdateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(await updateBranch(String(req.params.id), req.tenantContext.tenantId, parsed.data));
  } catch (e) { handleAppError(e, res); }
});

branchRouter.delete('/:id', authorize('branch:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteBranch(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});

// ── Users ─────────────────────────────────────────────────────────────────────

export const usersRouter = Router();

usersRouter.post('/', authorize('user:manage'), async (req, res) => {
  const parsed = userCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(await createUser({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

usersRouter.get('/', authorize('user:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { res.status(200).json(await listUsers(req.tenantContext.tenantId, req.tenantContext.hospitalId)); } catch (e) { handleAppError(e, res); }
});

usersRouter.delete('/:id', authorize('user:manage'), async (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try { await deleteUser(String(req.params.id), req.tenantContext.tenantId); res.status(204).end(); } catch (e) { handleAppError(e, res); }
});
