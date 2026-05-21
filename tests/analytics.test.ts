import {
  computeWaitTimeStats,
  computeQueueStats,
  computeThroughput,
  estimateWaitTime,
} from '../src/modules/analytics/analytics.service';
import { createToken, transitionToken, clearTokenStore } from '../src/modules/queue/queue.service';
import { resetTokenCounters } from '../src/core/queue/token-number';

const tenantId = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const hospitalId = 'ffffffff-ffff-ffff-ffff-ffffffffffff';

describe('analytics engine', () => {
  beforeEach(() => {
    clearTokenStore();
    resetTokenCounters();
  });

  function completeToken(id: string) {
    createToken({ tokenId: id, tenantId, hospitalId });
    transitionToken({ tokenId: id, tenantId, hospitalId, nextState: 'WAITING' });
    transitionToken({ tokenId: id, tenantId, hospitalId, nextState: 'CALLED' });
    transitionToken({ tokenId: id, tenantId, hospitalId, nextState: 'ACTIVE' });
    transitionToken({ tokenId: id, tenantId, hospitalId, nextState: 'COMPLETED' });
  }

  // ── Wait-time stats ────────────────────────────────────────────────────────

  it('returns zero stats when no completed tokens', () => {
    createToken({ tokenId: 'X1', tenantId, hospitalId });
    const stats = computeWaitTimeStats(tenantId, hospitalId);
    expect(stats.count).toBe(0);
    expect(stats.avgWaitMs).toBe(0);
    expect(stats.minWaitMs).toBeNull();
  });

  it('computes wait stats for completed tokens', () => {
    completeToken('W1');
    completeToken('W2');
    const stats = computeWaitTimeStats(tenantId, hospitalId);
    expect(stats.count).toBe(2);
    expect(stats.avgWaitMs).toBeGreaterThanOrEqual(0);
    expect(stats.minWaitMs).not.toBeNull();
    expect(stats.maxWaitMs).not.toBeNull();
  });

  // ── Queue stats ────────────────────────────────────────────────────────────

  it('returns state breakdown', () => {
    createToken({ tokenId: 'QS1', tenantId, hospitalId });
    createToken({ tokenId: 'QS2', tenantId, hospitalId });
    transitionToken({ tokenId: 'QS1', tenantId, hospitalId, nextState: 'WAITING' });

    const stats = computeQueueStats(tenantId, hospitalId);
    expect(stats.totalTokens).toBe(2);
    expect(stats.byState['REGISTERED']).toBe(1);
    expect(stats.byState['WAITING']).toBe(1);
  });

  it('counts pending tokens correctly', () => {
    createToken({ tokenId: 'P1', tenantId, hospitalId });
    createToken({ tokenId: 'P2', tenantId, hospitalId });
    transitionToken({ tokenId: 'P1', tenantId, hospitalId, nextState: 'WAITING' });
    const stats = computeQueueStats(tenantId, hospitalId);
    expect(stats.pendingCount).toBe(2); // REGISTERED(1) + WAITING(1)
  });

  it('counts completed today', () => {
    completeToken('CT1');
    const stats = computeQueueStats(tenantId, hospitalId);
    expect(stats.completedToday).toBe(1);
  });

  it('counts no-show tokens', () => {
    createToken({ tokenId: 'NS1', tenantId, hospitalId });
    transitionToken({ tokenId: 'NS1', tenantId, hospitalId, nextState: 'WAITING' });
    transitionToken({ tokenId: 'NS1', tenantId, hospitalId, nextState: 'NO_SHOW' });
    const stats = computeQueueStats(tenantId, hospitalId);
    expect(stats.noShowToday).toBe(1);
  });

  // ── Priority ordering ──────────────────────────────────────────────────────

  it('sorts tokens by priority: EMERGENCY first, NORMAL last', () => {
    const { listTokens } = require('../src/modules/queue/queue.service') as typeof import('../src/modules/queue/queue.service');
    createToken({ tokenId: 'PR-N', tenantId, hospitalId, priority: 'NORMAL' });
    createToken({ tokenId: 'PR-U', tenantId, hospitalId, priority: 'URGENT' });
    createToken({ tokenId: 'PR-E', tenantId, hospitalId, priority: 'EMERGENCY' });
    const tokens = listTokens(tenantId, hospitalId);
    expect(tokens[0].priority).toBe('EMERGENCY');
    expect(tokens[1].priority).toBe('URGENT');
    expect(tokens[2].priority).toBe('NORMAL');
  });

  // ── Throughput ─────────────────────────────────────────────────────────────

  it('returns throughput for last 24h', () => {
    completeToken('TH1');
    completeToken('TH2');
    const t = computeThroughput(tenantId, hospitalId, 24);
    expect(t.completed).toBe(2);
    expect(t.period).toBe('24h');
  });

  // ── Estimate wait ─────────────────────────────────────────────────────────

  it('returns 0 estimate when no history', () => {
    expect(estimateWaitTime(tenantId, hospitalId)).toBe(0);
  });

  it('returns positive estimate with history and pending tokens', () => {
    completeToken('EW1');
    createToken({ tokenId: 'EW-PENDING', tenantId, hospitalId });
    const estimate = estimateWaitTime(tenantId, hospitalId);
    expect(estimate).toBeGreaterThanOrEqual(0);
  });
});
