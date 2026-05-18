import { EventEmitter } from 'events';
import { isValidTransition, TokenState } from '../../core/queue/token-lifecycle';
import { generateTokenNumber } from '../../core/queue/token-number';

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
  branchId?: string;
  queueId?: string;
  patientId?: string;
  counterId?: string;
  state: TokenState;
  priority: Priority;
  tokenNumber: string;
  calledAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  noShowAt?: Date;
  heldAt?: Date;
  createdAt: Date;
};

export const queueEvents = new EventEmitter();
const tokenStore = new Map<string, Token>();

export function createToken(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  queueId?: string;
  patientId?: string;
  priority?: Priority;
  tokenNumber?: string;
}): Token {
  const queueId = params.queueId ?? params.tenantId;
  const token: Token = {
    id: params.tokenId,
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    queueId,
    patientId: params.patientId,
    state: 'REGISTERED',
    priority: params.priority ?? 'NORMAL',
    tokenNumber: params.tokenNumber ?? generateTokenNumber(queueId),
    createdAt: new Date(),
  };
  tokenStore.set(token.id, token);
  queueEvents.emit('queue:update', token);
  return token;
}

export function transitionToken(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  nextState: TokenState;
  counterId?: string;
}): Token {
  const token = tokenStore.get(params.tokenId);
  if (!token) {
    throw new Error('Token not found');
  }

  if (token.tenantId !== params.tenantId || token.hospitalId !== params.hospitalId) {
    throw new Error('Cross-tenant operation denied');
  }

  if (!isValidTransition(token.state, params.nextState)) {
    throw new Error(`Invalid token transition from ${token.state} to ${params.nextState}`);
  }

  const prevState = token.state;
  token.state = params.nextState;
  if (params.counterId !== undefined) token.counterId = params.counterId;
  if (params.nextState === 'CALLED') token.calledAt = new Date();
  if (params.nextState === 'ACTIVE') token.startedAt = new Date();
  if (params.nextState === 'COMPLETED') token.completedAt = new Date();
  if (params.nextState === 'NO_SHOW') token.noShowAt = new Date();
  if (params.nextState === 'ON_HOLD') token.heldAt = new Date();
  if (params.nextState === 'WAITING' && prevState === 'ON_HOLD') token.heldAt = undefined;

  queueEvents.emit('queue:update', token);
  return token;
}

export function assignCounter(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  counterId: string;
}): Token {
  const token = tokenStore.get(params.tokenId);
  if (!token) throw new Error('Token not found');
  if (token.tenantId !== params.tenantId || token.hospitalId !== params.hospitalId) {
    throw new Error('Cross-tenant operation denied');
  }
  token.counterId = params.counterId;
  queueEvents.emit('queue:update', token);
  return token;
}

export function listTokens(
  tenantId: string,
  hospitalId: string,
  queueId?: string,
  state?: TokenState,
): Token[] {
  return Array.from(tokenStore.values())
    .filter(
      (t) =>
        t.tenantId === tenantId &&
        t.hospitalId === hospitalId &&
        (queueId === undefined || t.queueId === queueId) &&
        (state === undefined || t.state === state),
    )
    .sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
}

/** Exposed for test teardown only. */
export function clearTokenStore(): void {
  tokenStore.clear();
}
