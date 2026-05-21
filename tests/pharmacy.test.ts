import {
  createPharmacyToken,
  listPharmacyQueue,
  updatePharmacyStatus,
  clearPharmacyStore,
} from '../src/modules/pharmacy/pharmacy.service';
import { createToken, transitionToken, clearTokenStore } from '../src/modules/queue/queue.service';
import { resetTokenCounters } from '../src/core/queue/token-number';

const tenantId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const hospitalId = 'dddddddd-dddd-dddd-dddd-dddddddddddd';

describe('pharmacy workflow', () => {
  beforeEach(() => {
    clearPharmacyStore();
    clearTokenStore();
    resetTokenCounters();
  });

  function makePharmacyReadyToken() {
    const token = createToken({ tokenId: 'TK-PH-001', tenantId, hospitalId });
    transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'WAITING' });
    transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'CALLED' });
    transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'ACTIVE' });
    transitionToken({ tokenId: token.id, tenantId, hospitalId, nextState: 'PHARMACY_QUEUE' });
    return token;
  }

  it('creates a pharmacy token from a PHARMACY_QUEUE token', () => {
    const token = makePharmacyReadyToken();
    const pt = createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });
    expect(pt.tokenId).toBe(token.id);
    expect(pt.status).toBe('PENDING');
  });

  it('rejects creating pharmacy token when source is not in PHARMACY_QUEUE state', () => {
    const token = createToken({ tokenId: 'TK-PH-002', tenantId, hospitalId });
    expect(() => createPharmacyToken({ tenantId, hospitalId, tokenId: token.id })).toThrow(
      'PHARMACY_QUEUE state',
    );
  });

  it('rejects creating duplicate pharmacy token for same queue token', () => {
    const token = makePharmacyReadyToken();
    createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });
    expect(() => createPharmacyToken({ tenantId, hospitalId, tokenId: token.id })).toThrow('already exists');
  });

  it('transitions through full pharmacy workflow', () => {
    const token = makePharmacyReadyToken();
    const pt = createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });

    const preparing = updatePharmacyStatus(pt.id, tenantId, 'PREPARING');
    expect(preparing.status).toBe('PREPARING');
    expect(preparing.preparedAt).toBeInstanceOf(Date);

    const ready = updatePharmacyStatus(pt.id, tenantId, 'READY');
    expect(ready.status).toBe('READY');
    expect(ready.readyAt).toBeInstanceOf(Date);

    const dispensed = updatePharmacyStatus(pt.id, tenantId, 'DISPENSED');
    expect(dispensed.status).toBe('DISPENSED');
    expect(dispensed.dispensedAt).toBeInstanceOf(Date);
  });

  it('rejects invalid pharmacy status transition', () => {
    const token = makePharmacyReadyToken();
    const pt = createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });
    expect(() => updatePharmacyStatus(pt.id, tenantId, 'DISPENSED')).toThrow('Cannot transition');
  });

  it('cancels a pending pharmacy token', () => {
    const token = makePharmacyReadyToken();
    const pt = createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });
    const cancelled = updatePharmacyStatus(pt.id, tenantId, 'CANCELLED');
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('filters pharmacy queue by status', () => {
    const t1 = createToken({ tokenId: 'PH-A1', tenantId, hospitalId });
    transitionToken({ tokenId: t1.id, tenantId, hospitalId, nextState: 'WAITING' });
    transitionToken({ tokenId: t1.id, tenantId, hospitalId, nextState: 'CALLED' });
    transitionToken({ tokenId: t1.id, tenantId, hospitalId, nextState: 'ACTIVE' });
    transitionToken({ tokenId: t1.id, tenantId, hospitalId, nextState: 'PHARMACY_QUEUE' });

    const t2 = createToken({ tokenId: 'PH-A2', tenantId, hospitalId });
    transitionToken({ tokenId: t2.id, tenantId, hospitalId, nextState: 'WAITING' });
    transitionToken({ tokenId: t2.id, tenantId, hospitalId, nextState: 'CALLED' });
    transitionToken({ tokenId: t2.id, tenantId, hospitalId, nextState: 'ACTIVE' });
    transitionToken({ tokenId: t2.id, tenantId, hospitalId, nextState: 'PHARMACY_QUEUE' });

    const pt1 = createPharmacyToken({ tenantId, hospitalId, tokenId: t1.id });
    createPharmacyToken({ tenantId, hospitalId, tokenId: t2.id });
    updatePharmacyStatus(pt1.id, tenantId, 'PREPARING');

    expect(listPharmacyQueue(tenantId, hospitalId, 'PREPARING')).toHaveLength(1);
    expect(listPharmacyQueue(tenantId, hospitalId, 'PENDING')).toHaveLength(1);
  });

  it('assigns counter to pharmacy token on status update', () => {
    const token = makePharmacyReadyToken();
    const pt = createPharmacyToken({ tenantId, hospitalId, tokenId: token.id });
    const updated = updatePharmacyStatus(pt.id, tenantId, 'PREPARING', { counterId: 'C1' });
    expect(updated.counterId).toBe('C1');
  });
});
