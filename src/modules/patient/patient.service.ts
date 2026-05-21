import { NotFoundError, BadRequestError } from '../../core/errors/app-error';
import { getPrismaClient } from '../../core/db/prisma';
import { createToken } from '../queue/queue.service';

export type Patient = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  uhid: string;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type Appointment = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  patientId: string;
  departmentId?: string | null;
  doctorId?: string | null;
  scheduledAt: Date;
  status: AppointmentStatus;
  type: AppointmentType;
  notes?: string | null;
  tokenId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export type AppointmentStatus = 'SCHEDULED' | 'CHECKED_IN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type AppointmentType = 'WALK_IN' | 'SCHEDULED';

// ── UHID generation ───────────────────────────────────────────────────────────

/** DB-backed UHID generator. */
async function computeNextUhid(hospitalCode: string, hospitalId: string, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prisma = getPrismaClient();
  const count = await prisma.patient.count({
    where: { hospitalId, tenantId, uhid: { startsWith: `${hospitalCode.toUpperCase()}-${year}-` } },
  });
  return `${hospitalCode.toUpperCase()}-${year}-${String(count + 1).padStart(6, '0')}`;
}

/** Synchronous UHID generator — kept for backward compatibility with test code. */
let _uhidCounter = 0;
export function generateUhid(hospitalCode: string): string {
  const year = new Date().getFullYear();
  _uhidCounter++;
  return `${hospitalCode.toUpperCase()}-${year}-${String(_uhidCounter).padStart(6, '0')}`;
}

// ── Patients ──────────────────────────────────────────────────────────────────

export async function registerPatient(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  hospitalCode?: string;
}): Promise<Patient> {
  const prisma = getPrismaClient();
  const code = params.hospitalCode ?? 'HOS';
  const uhid = await computeNextUhid(code, params.hospitalId, params.tenantId);
  const patient = await prisma.patient.create({
    data: {
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      uhid,
      firstName: params.firstName,
      lastName: params.lastName,
      phone: params.phone,
    },
  });
  return { ...patient, dateOfBirth: params.dateOfBirth };
}

export async function findPatientByUhid(uhid: string, tenantId: string): Promise<Patient> {
  const p = await getPrismaClient().patient.findFirst({
    where: { uhid, tenantId, deletedAt: null },
  });
  if (!p) throw new NotFoundError(`Patient with UHID '${uhid}' not found`);
  return p;
}

export async function listPatients(
  tenantId: string,
  hospitalId: string,
  search?: string,
): Promise<Patient[]> {
  const prisma = getPrismaClient();
  const all = await prisma.patient.findMany({ where: { tenantId, hospitalId, deletedAt: null } });
  if (!search) return all;
  const q = search.toLowerCase();
  return all.filter((p) =>
    p.firstName.toLowerCase().includes(q) ||
    (p.lastName?.toLowerCase().includes(q) ?? false) ||
    p.uhid.toLowerCase().includes(q) ||
    (p.phone?.includes(q) ?? false),
  );
}

export async function getPatient(id: string, tenantId: string): Promise<Patient> {
  const p = await getPrismaClient().patient.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!p) throw new NotFoundError('Patient not found');
  return p;
}

// ── QR Check-in: creates token from patient UHID ─────────────────────────────

export async function checkInPatient(params: {
  uhid: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  queueId?: string;
  priority?: 'NORMAL' | 'URGENT' | 'EMERGENCY';
}): Promise<{ patient: Patient; token: Awaited<ReturnType<typeof createToken>> }> {
  const patient = await findPatientByUhid(params.uhid, params.tenantId);
  const token = await createToken({
    tokenId: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    queueId: params.queueId,
    patientId: patient.id,
    priority: params.priority,
  });
  return { patient, token };
}

// ── Appointments ──────────────────────────────────────────────────────────────

const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: ['SCHEDULED'],
};

export async function createAppointment(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  patientId: string;
  departmentId?: string;
  doctorId?: string;
  scheduledAt: Date;
  type: AppointmentType;
  notes?: string;
}): Promise<Appointment> {
  await getPatient(params.patientId, params.tenantId);
  const prisma = getPrismaClient();
  const appt = await prisma.appointment.create({
    data: {
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      patientId: params.patientId,
      scheduledAt: params.scheduledAt,
      status: 'SCHEDULED',
    },
  });
  return {
    ...appt,
    departmentId: params.departmentId,
    doctorId: params.doctorId,
    type: params.type,
    notes: params.notes,
    status: appt.status as AppointmentStatus,
  };
}

export async function listAppointments(
  tenantId: string,
  hospitalId: string,
  date?: string,
  status?: AppointmentStatus,
): Promise<Appointment[]> {
  const prisma = getPrismaClient();
  const records = await prisma.appointment.findMany({
    where: {
      tenantId,
      hospitalId,
      deletedAt: null,
      ...(status ? { status } : {}),
    },
  });
  return records
    .filter((a) => {
      if (date) {
        const apptDate = a.scheduledAt.toISOString().slice(0, 10);
        if (apptDate !== date) return false;
      }
      return true;
    })
    .map((a) => ({ ...a, status: a.status as AppointmentStatus, type: 'SCHEDULED' as AppointmentType }));
}

export async function getAppointment(id: string, tenantId: string): Promise<Appointment> {
  const a = await getPrismaClient().appointment.findFirst({ where: { id, tenantId, deletedAt: null } });
  if (!a) throw new NotFoundError('Appointment not found');
  return { ...a, status: a.status as AppointmentStatus, type: 'SCHEDULED' as AppointmentType };
}

export async function updateAppointmentStatus(
  id: string,
  tenantId: string,
  status: AppointmentStatus,
): Promise<Appointment> {
  const appt = await getAppointment(id, tenantId);
  const allowed = APPOINTMENT_TRANSITIONS[appt.status];
  if (!allowed.includes(status)) {
    throw new BadRequestError(
      `Cannot transition appointment from '${appt.status}' to '${status}'`,
    );
  }
  const updated = await getPrismaClient().appointment.update({
    where: { id },
    data: { status, updatedAt: new Date() },
  });
  return { ...updated, status: updated.status as AppointmentStatus, type: 'SCHEDULED' as AppointmentType };
}

/** No-op — kept for backward compatibility with test imports. */
export function clearPatientStore(): void {
  _uhidCounter = 0;
}
