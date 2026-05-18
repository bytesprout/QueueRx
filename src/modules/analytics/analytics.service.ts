import { listTokens, type Token } from '../queue/queue.service';
import { listPharmacyQueue } from '../pharmacy/pharmacy.service';

export type WaitTimeStats = {
  queueId: string | undefined;
  count: number;
  avgWaitMs: number;
  avgServiceMs: number;
  avgTotalMs: number;
  minWaitMs: number | null;
  maxWaitMs: number | null;
};

export type QueueStats = {
  tenantId: string;
  hospitalId: string;
  totalTokens: number;
  byState: Record<string, number>;
  byPriority: Record<string, number>;
  pendingCount: number;
  activeCount: number;
  completedToday: number;
  noShowToday: number;
};

export type ThroughputStats = {
  period: string;
  completed: number;
  noShow: number;
  avgWaitMs: number | null;
};

function isToday(date: Date): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10) === today;
}

// ── Wait-time analytics ───────────────────────────────────────────────────────

export function computeWaitTimeStats(
  tenantId: string,
  hospitalId: string,
  queueId?: string,
): WaitTimeStats {
  const tokens = listTokens(tenantId, hospitalId, queueId);
  const completed = tokens.filter((t) => t.completedAt && t.calledAt);

  let totalWaitMs = 0;
  let totalServiceMs = 0;
  let totalEndToEndMs = 0;
  let minWait: number | null = null;
  let maxWait: number | null = null;

  for (const t of completed) {
    const waitMs = t.calledAt!.getTime() - t.createdAt.getTime();
    const serviceMs = t.completedAt!.getTime() - (t.startedAt?.getTime() ?? t.calledAt!.getTime());
    const totalMs = t.completedAt!.getTime() - t.createdAt.getTime();

    totalWaitMs += waitMs;
    totalServiceMs += serviceMs;
    totalEndToEndMs += totalMs;
    if (minWait === null || waitMs < minWait) minWait = waitMs;
    if (maxWait === null || waitMs > maxWait) maxWait = waitMs;
  }

  const n = completed.length;
  return {
    queueId,
    count: n,
    avgWaitMs: n > 0 ? Math.round(totalWaitMs / n) : 0,
    avgServiceMs: n > 0 ? Math.round(totalServiceMs / n) : 0,
    avgTotalMs: n > 0 ? Math.round(totalEndToEndMs / n) : 0,
    minWaitMs: minWait,
    maxWaitMs: maxWait,
  };
}

// ── Real-time queue stats ─────────────────────────────────────────────────────

export function computeQueueStats(tenantId: string, hospitalId: string): QueueStats {
  const tokens = listTokens(tenantId, hospitalId);

  const byState: Record<string, number> = {};
  const byPriority: Record<string, number> = {};
  let completedToday = 0;
  let noShowToday = 0;

  for (const t of tokens) {
    byState[t.state] = (byState[t.state] ?? 0) + 1;
    byPriority[t.priority] = (byPriority[t.priority] ?? 0) + 1;
    if (t.state === 'COMPLETED' && t.completedAt && isToday(t.completedAt)) completedToday++;
    if (t.state === 'NO_SHOW' && t.noShowAt && isToday(t.noShowAt)) noShowToday++;
  }

  const pending = ['REGISTERED', 'WAITING', 'CALLED'] as const;
  const active = ['ACTIVE', 'ON_HOLD'] as const;
  const pendingCount = pending.reduce((s, st) => s + (byState[st] ?? 0), 0);
  const activeCount = active.reduce((s, st) => s + (byState[st] ?? 0), 0);

  return {
    tenantId,
    hospitalId,
    totalTokens: tokens.length,
    byState,
    byPriority,
    pendingCount,
    activeCount,
    completedToday,
    noShowToday,
  };
}

// ── Throughput (last N hours) ─────────────────────────────────────────────────

export function computeThroughput(
  tenantId: string,
  hospitalId: string,
  hours = 24,
): ThroughputStats {
  const since = new Date(Date.now() - hours * 3_600_000);
  const tokens = listTokens(tenantId, hospitalId);

  const inWindow = tokens.filter((t) => t.createdAt >= since);
  const completed = inWindow.filter((t) => t.state === 'COMPLETED');
  const noShow = inWindow.filter((t) => t.state === 'NO_SHOW');

  let totalWait = 0;
  let countWithWait = 0;
  for (const t of completed) {
    if (t.calledAt) {
      totalWait += t.calledAt.getTime() - t.createdAt.getTime();
      countWithWait++;
    }
  }

  return {
    period: `${hours}h`,
    completed: completed.length,
    noShow: noShow.length,
    avgWaitMs: countWithWait > 0 ? Math.round(totalWait / countWithWait) : null,
  };
}

// ── Pharmacy analytics ────────────────────────────────────────────────────────

export type PharmacyStats = {
  total: number;
  pending: number;
  preparing: number;
  ready: number;
  dispensedToday: number;
  avgDispenseMs: number | null;
};

export function computePharmacyStats(tenantId: string, hospitalId: string): PharmacyStats {
  const all = listPharmacyQueue(tenantId, hospitalId);
  let dispensedToday = 0;
  let totalDispenseMs = 0;
  let countDispense = 0;

  for (const pt of all) {
    if (pt.status === 'DISPENSED' && pt.dispensedAt && isToday(pt.dispensedAt)) {
      dispensedToday++;
      totalDispenseMs += pt.dispensedAt.getTime() - pt.createdAt.getTime();
      countDispense++;
    }
  }

  return {
    total: all.length,
    pending: all.filter((pt) => pt.status === 'PENDING').length,
    preparing: all.filter((pt) => pt.status === 'PREPARING').length,
    ready: all.filter((pt) => pt.status === 'READY').length,
    dispensedToday,
    avgDispenseMs: countDispense > 0 ? Math.round(totalDispenseMs / countDispense) : null,
  };
}

/** Predict estimated wait for next token joining the queue. */
export function estimateWaitTime(tenantId: string, hospitalId: string, queueId?: string): number {
  const stats = computeWaitTimeStats(tenantId, hospitalId, queueId);
  const queueStats = computeQueueStats(tenantId, hospitalId);
  if (stats.count === 0) return 0;
  return Math.round(stats.avgWaitMs + queueStats.pendingCount * (stats.avgServiceMs || 60_000));
}
