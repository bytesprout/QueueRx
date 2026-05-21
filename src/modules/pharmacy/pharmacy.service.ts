import { NotFoundError, BadRequestError } from '../../core/errors/app-error';
import { getPrismaClient } from '../../core/db/prisma';
import { listTokens } from '../queue/queue.service';

export type PharmacyStatus = 'PENDING' | 'PREPARING' | 'READY' | 'DISPENSED' | 'CANCELLED';

export type PharmacyToken = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  tokenId: string;
  status: PharmacyStatus;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

const PHARMACY_TRANSITIONS: Record<PharmacyStatus, PharmacyStatus[]> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['DISPENSED'],
  DISPENSED: [],
  CANCELLED: [],
};

export async function createPharmacyToken(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  tokenId: string;
  patientId?: string;
  prescriptionNotes?: string;
}): Promise<PharmacyToken> {
  const prisma = getPrismaClient();

  const queueTokens = await listTokens(params.tenantId, params.hospitalId);
  const sourceToken = queueTokens.find((t) => t.id === params.tokenId);
  if (!sourceToken) {
    throw new NotFoundError('Queue token not found');
  }
  if (sourceToken.state !== 'PHARMACY_QUEUE') {
    throw new BadRequestError(
      `Queue token must be in PHARMACY_QUEUE state to create a pharmacy token (current: ${sourceToken.state})`,
    );
  }

  const existing = await prisma.pharmacyToken.findFirst({
    where: {
      tokenId: params.tokenId,
      tenantId: params.tenantId,
      deletedAt: null,
      NOT: { status: 'CANCELLED' },
    },
  });
  if (existing) {
    throw new BadRequestError('Pharmacy token already exists for this queue token');
  }

  const pt = await prisma.pharmacyToken.create({
    data: {
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      tokenId: params.tokenId,
      status: 'PENDING',
    },
  });
  return { ...pt, status: pt.status as PharmacyStatus };
}

export async function listPharmacyQueue(
  tenantId: string,
  hospitalId: string,
  status?: PharmacyStatus,
): Promise<PharmacyToken[]> {
  const prisma = getPrismaClient();
  const records = await prisma.pharmacyToken.findMany({
    where: {
      tenantId,
      hospitalId,
      deletedAt: null,
      ...(status ? { status } : {}),
    },
    orderBy: [{ createdAt: 'asc' }],
  });
  return records.map((r) => ({ ...r, status: r.status as PharmacyStatus }));
}

export async function getPharmacyToken(id: string, tenantId: string): Promise<PharmacyToken> {
  const pt = await getPrismaClient().pharmacyToken.findFirst({
    where: { id, tenantId, deletedAt: null },
  });
  if (!pt) throw new NotFoundError('Pharmacy token not found');
  return { ...pt, status: pt.status as PharmacyStatus };
}

export async function updatePharmacyStatus(
  id: string,
  tenantId: string,
  status: PharmacyStatus,
  _params?: { counterId?: string },
): Promise<PharmacyToken> {
  const pt = await getPharmacyToken(id, tenantId);
  const allowed = PHARMACY_TRANSITIONS[pt.status];
  if (!allowed.includes(status)) {
    throw new BadRequestError(
      `Cannot transition pharmacy token from '${pt.status}' to '${status}'`,
    );
  }
  const updated = await getPrismaClient().pharmacyToken.update({
    where: { id },
    data: { status, updatedAt: new Date() },
  });
  return { ...updated, status: updated.status as PharmacyStatus };
}

/** No-op — kept for backward compatibility with test imports. */
export function clearPharmacyStore(): void {
  // no-op: data is now persisted in the database
}
