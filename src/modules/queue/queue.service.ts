import { EventEmitter } from 'events';
import { isValidTransition, TokenState } from '../../core/queue/token-lifecycle';
import { generateTokenNumber } from '../../core/queue/token-number';
import { getPrismaClient } from '../../core/db/prisma';

export type Priority = 'NORMAL' | 'URGENT' | 'EMERGENCY';

const PRIORITY_ORDER: Record<Priority, number> = {
  EMERGENCY: 0,
  URGENT: 1,
  NORMAL: 2,
};

export type Token = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string | null;
  queueId?: string | null;
  patientId?: string | null;
  counterId?: string | null;
  state: TokenState;
  priority: Priority;
  tokenNumber: string;
  calledAt?: Date | null;
  startedAt?: Date | null;
  completedAt?: Date | null;
  noShowAt?: Date | null;
  heldAt?: Date | null;
  createdAt: Date;
};

export const queueEvents = new EventEmitter();

type PrismaTokenRecord = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId: string | null;
  queueId: string;
  patientId: string | null;
  counterId: string | null;
  state: string;
  priority: string;
  tokenNumber: string | null;
  calledAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  noShowAt: Date | null;
  heldAt: Date | null;
  createdAt: Date;
};

function mapToken(record: PrismaTokenRecord): Token {
  return {
    id: record.id,
    tenantId: record.tenantId,
    hospitalId: record.hospitalId,
    branchId: record.branchId,
    queueId: record.queueId,
    patientId: record.patientId,
    counterId: record.counterId,
    state: record.state as TokenState,
    priority: record.priority as Priority,
    tokenNumber: record.tokenNumber ?? '',
    calledAt: record.calledAt,
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    noShowAt: record.noShowAt,
    heldAt: record.heldAt,
    createdAt: record.createdAt,
  };
}

export async function createToken(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  queueId?: string;
  patientId?: string;
  priority?: Priority;
  tokenNumber?: string;
}): Promise<Token> {
  const prisma = getPrismaClient();
  const queueId = params.queueId ?? params.tenantId;
  const tokenNumber = params.tokenNumber ?? (await generateTokenNumber(queueId));

  const record = await prisma.token.create({
    data: {
      id: params.tokenId,
      tenantId: params.tenantId,
      hospitalId: params.hospitalId,
      branchId: params.branchId,
      queueId,
      patientId: params.patientId,
      state: 'REGISTERED',
      priority: params.priority ?? 'NORMAL',
      tokenNumber,
    },
  });

  const token = mapToken(record);
  queueEvents.emit('queue:update', token);
  return token;
}

export async function transitionToken(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  nextState: TokenState;
  counterId?: string;
}): Promise<Token> {
  const prisma = getPrismaClient();

  const existing = await prisma.token.findFirst({
    where: { id: params.tokenId, deletedAt: null },
  });
  if (!existing) throw new Error('Token not found');

  if (existing.tenantId !== params.tenantId || existing.hospitalId !== params.hospitalId) {
    throw new Error('Cross-tenant operation denied');
  }

  const currentState = existing.state as TokenState;
  if (!isValidTransition(currentState, params.nextState)) {
    throw new Error(`Invalid token transition from ${currentState} to ${params.nextState}`);
  }

  const now = new Date();
  const updateData: {
    state: TokenState;
    counterId?: string;
    calledAt?: Date;
    startedAt?: Date;
    completedAt?: Date;
    noShowAt?: Date;
    heldAt?: Date | null;
  } = { state: params.nextState };

  if (params.counterId !== undefined) updateData.counterId = params.counterId;
  if (params.nextState === 'CALLED') updateData.calledAt = now;
  if (params.nextState === 'ACTIVE') updateData.startedAt = now;
  if (params.nextState === 'COMPLETED') updateData.completedAt = now;
  if (params.nextState === 'NO_SHOW') updateData.noShowAt = now;
  if (params.nextState === 'ON_HOLD') updateData.heldAt = now;
  if (params.nextState === 'WAITING' && currentState === 'ON_HOLD') updateData.heldAt = null;

  const updated = await prisma.token.update({
    where: { id: params.tokenId },
    data: updateData,
  });

  const token = mapToken(updated);
  queueEvents.emit('queue:update', token);
  return token;
}

export async function assignCounter(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  counterId: string;
}): Promise<Token> {
  const prisma = getPrismaClient();

  const existing = await prisma.token.findFirst({
    where: { id: params.tokenId, deletedAt: null },
  });
  if (!existing) throw new Error('Token not found');
  if (existing.tenantId !== params.tenantId || existing.hospitalId !== params.hospitalId) {
    throw new Error('Cross-tenant operation denied');
  }

  const updated = await prisma.token.update({
    where: { id: params.tokenId },
    data: { counterId: params.counterId },
  });

  const token = mapToken(updated);
  queueEvents.emit('queue:update', token);
  return token;
}

export async function listTokens(
  tenantId: string,
  hospitalId: string,
  queueId?: string,
  state?: TokenState,
): Promise<Token[]> {
  const prisma = getPrismaClient();

  const records = await prisma.token.findMany({
    where: {
      tenantId,
      hospitalId,
      deletedAt: null,
      ...(queueId !== undefined ? { queueId } : {}),
      ...(state !== undefined ? { state } : {}),
    },
    orderBy: [{ createdAt: 'asc' }],
  });

  return records
    .map(mapToken)
    .sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
}
