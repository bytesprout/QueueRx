import { listTokens } from '../queue/queue.service';
import { listPharmacyQueue } from '../pharmacy/pharmacy.service';
import { listAppointments } from '../patient/patient.service';
import { BadRequestError } from '../../core/errors/app-error';
import type { Token } from '../queue/queue.service';
import type { PharmacyToken } from '../pharmacy/pharmacy.service';
import type { Appointment } from '../patient/patient.service';

export type SyncOperationType = 'TOKEN_CREATE' | 'TOKEN_TRANSITION' | 'APPOINTMENT_CREATE' | 'APPOINTMENT_STATUS' | 'PATIENT_CREATE';

export type SyncOperation = {
  offlineId: string;
  type: SyncOperationType;
  tenantId: string;
  hospitalId: string;
  data: Record<string, unknown>;
  clientTimestamp: Date;
  status: 'PENDING' | 'APPLIED' | 'CONFLICT' | 'REJECTED';
  serverTimestamp?: Date;
  conflictReason?: string;
};

export type QueueSnapshot = {
  tenantId: string;
  hospitalId: string;
  snapshotAt: Date;
  tokens: Token[];
  pharmacyTokens: PharmacyToken[];
  appointments: Appointment[];
};

const operationLog = new Map<string, SyncOperation>();

// ── Snapshot ──────────────────────────────────────────────────────────────────

export async function takeSnapshot(tenantId: string, hospitalId: string): Promise<QueueSnapshot> {
  const [tokens, pharmacyTokens, appointments] = await Promise.all([
    listTokens(tenantId, hospitalId),
    listPharmacyQueue(tenantId, hospitalId),
    listAppointments(tenantId, hospitalId),
  ]);
  return {
    tenantId,
    hospitalId,
    snapshotAt: new Date(),
    tokens,
    pharmacyTokens,
    appointments,
  };
}

// ── Record an offline operation ───────────────────────────────────────────────

export function recordOperation(params: {
  offlineId: string;
  type: SyncOperationType;
  tenantId: string;
  hospitalId: string;
  data: Record<string, unknown>;
  clientTimestamp: Date;
}): SyncOperation {
  const existing = operationLog.get(params.offlineId);
  if (existing) return existing; // idempotent

  const op: SyncOperation = {
    ...params,
    status: 'PENDING',
  };
  operationLog.set(op.offlineId, op);
  return op;
}

// ── Reconcile a batch of offline operations ───────────────────────────────────

export async function reconcileOperations(
  tenantId: string,
  hospitalId: string,
  operations: Array<{
    offlineId: string;
    type: SyncOperationType;
    data: Record<string, unknown>;
    clientTimestamp: string;
  }>,
): Promise<SyncOperation[]> {
  if (!Array.isArray(operations)) throw new BadRequestError('operations must be an array');

  const results: SyncOperation[] = [];

  for (const raw of operations) {
    const clientTimestamp = new Date(raw.clientTimestamp);
    if (isNaN(clientTimestamp.getTime())) {
      const op = recordOperation({ ...raw, tenantId, hospitalId, clientTimestamp: new Date() });
      op.status = 'REJECTED';
      op.conflictReason = 'Invalid clientTimestamp';
      op.serverTimestamp = new Date();
      results.push(op);
      continue;
    }

    const op = recordOperation({ ...raw, tenantId, hospitalId, clientTimestamp });

    if (op.status !== 'PENDING') {
      results.push(op);
      continue;
    }

    try {
      await applyOperation(op);
      op.status = 'APPLIED';
      op.serverTimestamp = new Date();
    } catch (err) {
      op.status = 'CONFLICT';
      op.conflictReason = err instanceof Error ? err.message : String(err);
      op.serverTimestamp = new Date();
    }

    results.push(op);
  }

  return results;
}

async function applyOperation(op: SyncOperation): Promise<void> {
  switch (op.type) {
    case 'TOKEN_CREATE': {
      const { createToken } = require('../queue/queue.service') as typeof import('../queue/queue.service');
      const data = op.data as { tokenId: string; queueId?: string; priority?: string };
      await createToken({
        tokenId: data.tokenId ?? crypto.randomUUID(),
        tenantId: op.tenantId,
        hospitalId: op.hospitalId,
        queueId: data.queueId,
        priority: (data.priority as 'NORMAL' | 'URGENT' | 'EMERGENCY') ?? 'NORMAL',
      });
      break;
    }
    case 'TOKEN_TRANSITION': {
      const { transitionToken } = require('../queue/queue.service') as typeof import('../queue/queue.service');
      const data = op.data as { tokenId: string; nextState: string };
      await transitionToken({
        tokenId: data.tokenId,
        tenantId: op.tenantId,
        hospitalId: op.hospitalId,
        nextState: data.nextState as import('../../core/queue/token-lifecycle').TokenState,
      });
      break;
    }
    case 'APPOINTMENT_CREATE': {
      const { createAppointment } = require('../patient/patient.service') as typeof import('../patient/patient.service');
      const data = op.data as { patientId: string; scheduledAt: string; type: string };
      await createAppointment({
        tenantId: op.tenantId,
        hospitalId: op.hospitalId,
        patientId: data.patientId,
        scheduledAt: new Date(data.scheduledAt),
        type: (data.type as 'WALK_IN' | 'SCHEDULED') ?? 'WALK_IN',
      });
      break;
    }
    case 'APPOINTMENT_STATUS': {
      const { updateAppointmentStatus } = require('../patient/patient.service') as typeof import('../patient/patient.service');
      const data = op.data as { appointmentId: string; status: string };
      await updateAppointmentStatus(
        data.appointmentId,
        op.tenantId,
        data.status as import('../patient/patient.service').AppointmentStatus,
      );
      break;
    }
    case 'PATIENT_CREATE': {
      const { registerPatient } = require('../patient/patient.service') as typeof import('../patient/patient.service');
      const data = op.data as { firstName: string; lastName?: string; phone?: string };
      await registerPatient({
        tenantId: op.tenantId,
        hospitalId: op.hospitalId,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
      });
      break;
    }
    default:
      throw new Error(`Unknown operation type: ${(op as SyncOperation).type}`);
  }
}

// ── List pending operations ───────────────────────────────────────────────────

export function listPendingOperations(
  tenantId: string,
  hospitalId: string,
): SyncOperation[] {
  return Array.from(operationLog.values()).filter(
    (op) => op.tenantId === tenantId && op.hospitalId === hospitalId && op.status === 'PENDING',
  );
}

/** Test teardown. */
export function clearSyncStore(): void {
  operationLog.clear();
}
