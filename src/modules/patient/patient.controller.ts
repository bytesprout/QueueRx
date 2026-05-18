import { Router } from 'express';
import { z } from 'zod';
import { authorize } from '../../core/rbac/authorize';
import { handleAppError } from '../../core/errors/app-error';
import {
  registerPatient,
  listPatients,
  getPatient,
  findPatientByUhid,
  checkInPatient,
  createAppointment,
  listAppointments,
  updateAppointmentStatus,
  type AppointmentStatus,
  type AppointmentType,
} from './patient.service';

const patientCreateSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  hospitalCode: z.string().optional(),
});

const checkInSchema = z.object({
  uhid: z.string().min(1),
  queueId: z.string().optional(),
  priority: z.enum(['NORMAL', 'URGENT', 'EMERGENCY']).optional(),
});

const appointmentCreateSchema = z.object({
  patientId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  doctorId: z.string().uuid().optional(),
  scheduledAt: z.string().datetime(),
  type: z.enum(['WALK_IN', 'SCHEDULED'] as [AppointmentType, ...AppointmentType[]]),
  notes: z.string().optional(),
});

const appointmentStatusSchema = z.object({
  status: z.enum(['SCHEDULED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as [AppointmentStatus, ...AppointmentStatus[]]),
});

// ── Patient routes ────────────────────────────────────────────────────────────

export const patientRouter = Router();

patientRouter.post('/', authorize('patient:manage'), (req, res) => {
  const parsed = patientCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(registerPatient({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

patientRouter.get('/', authorize('patient:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const { search } = req.query as { search?: string };
  res.status(200).json(listPatients(req.tenantContext.tenantId, req.tenantContext.hospitalId, search));
});

patientRouter.get('/uhid/:uhid', authorize('patient:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(findPatientByUhid(String(req.params.uhid), req.tenantContext.tenantId));
  } catch (e) { handleAppError(e, res); }
});

patientRouter.get('/:id', authorize('patient:manage'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  try {
    res.status(200).json(getPatient(String(req.params.id), req.tenantContext.tenantId));
  } catch (e) { handleAppError(e, res); }
});

patientRouter.post('/check-in', authorize('patient:manage'), (req, res) => {
  const parsed = checkInSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(checkInPatient({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      ...parsed.data,
    }));
  } catch (e) { handleAppError(e, res); }
});

// ── Appointment routes ────────────────────────────────────────────────────────

export const appointmentRouter = Router();

appointmentRouter.post('/', authorize('appointment:create'), (req, res) => {
  const parsed = appointmentCreateSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(201).json(createAppointment({
      tenantId: req.tenantContext.tenantId,
      hospitalId: req.tenantContext.hospitalId,
      branchId: req.tenantContext.branchId,
      ...parsed.data,
      scheduledAt: new Date(parsed.data.scheduledAt),
    }));
  } catch (e) { handleAppError(e, res); }
});

appointmentRouter.get('/', authorize('queue:read'), (req, res) => {
  if (!req.tenantContext) { res.status(400).json({ error: 'Missing tenant context' }); return; }
  const { date, status } = req.query as { date?: string; status?: string };
  res.status(200).json(
    listAppointments(req.tenantContext.tenantId, req.tenantContext.hospitalId, date, status as AppointmentStatus | undefined),
  );
});

appointmentRouter.patch('/:id/status', authorize('queue:manage'), (req, res) => {
  const parsed = appointmentStatusSchema.safeParse(req.body);
  if (!parsed.success || !req.tenantContext) {
    res.status(400).json({ error: parsed.success ? 'Missing tenant context' : parsed.error.flatten() });
    return;
  }
  try {
    res.status(200).json(
      updateAppointmentStatus(String(req.params.id), req.tenantContext.tenantId, parsed.data.status),
    );
  } catch (e) { handleAppError(e, res); }
});
