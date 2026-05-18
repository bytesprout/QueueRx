import { EventEmitter } from 'events';
import { isValidTransition, TokenState } from '../../core/queue/token-lifecycle';

type Token = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  state: TokenState;
  calledAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
};

export const queueEvents = new EventEmitter();
const tokenStore = new Map<string, Token>();

export function createToken(params: {
  tokenId: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
}): Token {
  const token: Token = {
    id: params.tokenId,
    tenantId: params.tenantId,
    hospitalId: params.hospitalId,
    branchId: params.branchId,
    state: 'REGISTERED',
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

  token.state = params.nextState;
  if (params.nextState === 'CALLED') token.calledAt = new Date();
  if (params.nextState === 'ACTIVE') token.startedAt = new Date();
  if (params.nextState === 'COMPLETED') token.completedAt = new Date();

  queueEvents.emit('queue:update', token);
  return token;
}

export function listTokens(tenantId: string, hospitalId: string): Token[] {
  return Array.from(tokenStore.values()).filter(
    (token) => token.tenantId === tenantId && token.hospitalId === hospitalId,
  );
}
