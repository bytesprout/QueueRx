import { NotFoundError, BadRequestError } from '../../core/errors/app-error';
import { createToken } from '../queue/queue.service';

export type Patient = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  uhid: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type Appointment = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  patientId: string;
  departmentId?: string;
  doctorId?: string;
  scheduledAt: Date;
  status: AppointmentStatus;
  type: AppointmentType;
  notes?: string;
  tokenId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

export type AppointmentStatus = 'SCHEDULED' | 'CHECKED_IN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type AppointmentType = 'WALK_IN' | 'SCHEDULED';

const patientStore = new Map<string, Patient>();
const appointmentStore = new Map<string, Appointment>();

// ── UHID generation ───────────────────────────────────────────────────────────

const uhidCounters = new Map<string, number>();

export function generateUhid(hospitalCode: string): string {
  const year = new Date().getFullYear();
  const key = `${hospitalCode}:${year}`;
  const seq = (uhidCounters.get(key) ?? 0) + 1;
  uhidCounters.set(key, seq);
  return `${hospitalCode.toUpperCase()}-${year}-${String(seq).padStart(6, '0')}`;
}

// ── Patients ──────────────────────────────────────────────────────────────────

export function registerPatient(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  hospitalCode?: string;
}): Patient {
  const code = params.hospitalCode ?? 'HOS';
  const patient: Patient = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    uhid: generateUhid(code),
    firstName: params.firstName,
    lastName: params.lastName,
    phone: params.phone,
    dateOfBirth: params.dateOfBirth,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  patientStore.set(patient.id, patient);
  return patient;
}

export function findPatientByUhid(uhid: string, tenantId: string): Patient {
  const p = Array.from(patientStore.values()).find(
    (pt) => pt.uhid === uhid && pt.tenantId === tenantId && !pt.deletedAt,
  );
  if (!p) throw new NotFoundError(`Patient with UHID '${uhid}' not found`);
  return p;
}

export function listPatients(
  tenantId: string,
  hospitalId: string,
  search?: string,
): Patient[] {
  return Array.from(patientStore.values()).filter((p) => {
    if (p.tenantId !== tenantId || p.hospitalId !== hospitalId || p.deletedAt) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        p.firstName.toLowerCase().includes(q) ||
        (p.lastName?.toLowerCase().includes(q) ?? false) ||
        p.uhid.toLowerCase().includes(q) ||
        (p.phone?.includes(q) ?? false)
      );
    }
    return true;
  });
}

export function getPatient(id: string, tenantId: string): Patient {
  const p = patientStore.get(id);
  if (!p || p.deletedAt || p.tenantId !== tenantId) throw new NotFoundError('Patient not found');
  return p;
}

// ── QR Check-in: creates token from patient UHID ─────────────────────────────

export function checkInPatient(params: {
  uhid: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  queueId?: string;
  priority?: 'NORMAL' | 'URGENT' | 'EMERGENCY';
}): { patient: Patient; token: ReturnType<typeof createToken> } {
  const patient = findPatientByUhid(params.uhid, params.tenantId);
  const token = createToken({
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

export function createAppointment(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  patientId: string;
  departmentId?: string;
  doctorId?: string;
  scheduledAt: Date;
  type: AppointmentType;
  notes?: string;
}): Appointment {
  // validate patient exists
  getPatient(params.patientId, params.tenantId);

  const appointment: Appointment = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    patientId: params.patientId,
    departmentId: params.departmentId,
    doctorId: params.doctorId,
    scheduledAt: params.scheduledAt,
    status: 'SCHEDULED',
    type: params.type,
    notes: params.notes,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  appointmentStore.set(appointment.id, appointment);
  return appointment;
}

export function listAppointments(
  tenantId: string,
  hospitalId: string,
  date?: string,
  status?: AppointmentStatus,
): Appointment[] {
  return Array.from(appointmentStore.values()).filter((a) => {
    if (a.tenantId !== tenantId || a.hospitalId !== hospitalId || a.deletedAt) return false;
    if (date) {
      const apptDate = a.scheduledAt.toISOString().slice(0, 10);
      if (apptDate !== date) return false;
    }
    if (status && a.status !== status) return false;
    return true;
  });
}

export function getAppointment(id: string, tenantId: string): Appointment {
  const a = appointmentStore.get(id);
  if (!a || a.deletedAt || a.tenantId !== tenantId) throw new NotFoundError('Appointment not found');
  return a;
}

const APPOINTMENT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: ['SCHEDULED'],
};

export function updateAppointmentStatus(
  id: string,
  tenantId: string,
  status: AppointmentStatus,
): Appointment {
  const appt = getAppointment(id, tenantId);
  const allowed = APPOINTMENT_TRANSITIONS[appt.status];
  if (!allowed.includes(status)) {
    throw new BadRequestError(
      `Cannot transition appointment from '${appt.status}' to '${status}'`,
    );
  }
  appt.status = status;
  appt.updatedAt = new Date();
  return appt;
}

/** Test teardown. */
export function clearPatientStore(): void {
  patientStore.clear();
  appointmentStore.clear();
  uhidCounters.clear();
}
