import { NotFoundError, BadRequestError } from '../../core/errors/app-error';
import { listTokens } from '../queue/queue.service';

export type PharmacyStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DISPENSED' | 'CANCELLED';

export type PharmacyToken = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  tokenId: string;
  patientId?: string;
  counterId?: string;
  prescriptionNotes?: string;
  status: PharmacyStatus;
  preparedAt?: Date;
  readyAt?: Date;
  dispensedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
};

const pharmacyStore = new Map<string, PharmacyToken>();

const PHARMACY_TRANSITIONS: Record<PharmacyStatus, PharmacyStatus[]> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['DISPENSED'],
  DISPENSED: [],
  CANCELLED: [],
};

export function createPharmacyToken(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  tokenId: string;
  patientId?: string;
  prescriptionNotes?: string;
}): PharmacyToken {
  // Validate the source queue token is in PHARMACY_QUEUE state
  const queueTokens = listTokens(params.tenantId, params.hospitalId);
  const sourceToken = queueTokens.find((t) => t.id === params.tokenId);
  if (!sourceToken) {
    throw new NotFoundError('Queue token not found');
  }
  if (sourceToken.state !== 'PHARMACY_QUEUE') {
    throw new BadRequestError(
      `Queue token must be in PHARMACY_QUEUE state to create a pharmacy token (current: ${sourceToken.state})`,
    );
  }

  // Prevent duplicates
  const existing = Array.from(pharmacyStore.values()).find(
    (pt) =>
      pt.tokenId === params.tokenId &&
      pt.tenantId === params.tenantId &&
      !pt.deletedAt &&
      pt.status !== 'CANCELLED',
  );
  if (existing) {
    throw new BadRequestError('Pharmacy token already exists for this queue token');
  }

  const pt: PharmacyToken = {
    id: crypto.randomUUID(),
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    tokenId: params.tokenId,
    patientId: params.patientId ?? sourceToken.patientId,
    prescriptionNotes: params.prescriptionNotes,
    status: 'PENDING',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  pharmacyStore.set(pt.id, pt);
  return pt;
}

export function listPharmacyQueue(
  tenantId: string,
  hospitalId: string,
  status?: PharmacyStatus,
): PharmacyToken[] {
  return Array.from(pharmacyStore.values())
    .filter(
      (pt) =>
        pt.tenantId === tenantId &&
        pt.hospitalId === hospitalId &&
        !pt.deletedAt &&
        (status === undefined || pt.status === status),
    )
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

export function getPharmacyToken(id: string, tenantId: string): PharmacyToken {
  const pt = pharmacyStore.get(id);
  if (!pt || pt.deletedAt || pt.tenantId !== tenantId) {
    throw new NotFoundError('Pharmacy token not found');
  }
  return pt;
}

export function updatePharmacyStatus(
  id: string,
  tenantId: string,
  status: PharmacyStatus,
  params?: { counterId?: string },
): PharmacyToken {
  const pt = getPharmacyToken(id, tenantId);
  const allowed = PHARMACY_TRANSITIONS[pt.status];
  if (!allowed.includes(status)) {
    throw new BadRequestError(
      `Cannot transition pharmacy token from '${pt.status}' to '${status}'`,
    );
  }

  pt.status = status;
  if (params?.counterId) pt.counterId = params.counterId;
  if (status === 'PREPARING') pt.preparedAt = new Date();
  if (status === 'READY') pt.readyAt = new Date();
  if (status === 'DISPENSED') pt.dispensedAt = new Date();
  pt.updatedAt = new Date();
  return pt;
}

/** Test teardown. */
export function clearPharmacyStore(): void {
  pharmacyStore.clear();
}
