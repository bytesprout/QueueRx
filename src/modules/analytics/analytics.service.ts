import { getPrismaClient } from '../../core/db/prisma';
import type { Token } from '../queue/queue.service';
import type { TokenState } from '../../core/queue/token-lifecycle';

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

export type PharmacyStats = {
  total: number;
  pending: number;
  preparing: number;
  ready: number;
  dispensedToday: number;
  avgDispenseMs: number | null;
};

type Priority = 'NORMAL' | 'URGENT' | 'EMERGENCY';

const PRIORITY_ORDER: Record<Priority, number> = {
  EMERGENCY: 0,
  URGENT: 1,
  NORMAL: 2,
};

function isToday(date: Date): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10) === today;
}

async function fetchTokens(
  tenantId: string,
  hospitalId: string,
  queueId?: string,
): Promise<Token[]> {
  const prisma = getPrismaClient();
  const records = await prisma.token.findMany({
    where: {
      tenantId,
      hospitalId,
      deletedAt: null,
      ...(queueId !== undefined ? { queueId } : {}),
    },
    orderBy: [{ createdAt: 'asc' }],
  });
  return records
    .map((r) => ({
      id: r.id,
      tenantId: r.tenantId,
      hospitalId: r.hospitalId,
      branchId: r.branchId,
      queueId: r.queueId,
      patientId: r.patientId,
      counterId: r.counterId,
      state: r.state as TokenState,
      priority: r.priority as Priority,
      tokenNumber: r.tokenNumber ?? '',
      calledAt: r.calledAt,
      startedAt: r.startedAt,
      completedAt: r.completedAt,
      noShowAt: r.noShowAt,
      heldAt: r.heldAt,
      createdAt: r.createdAt,
    }))
    .sort((a, b) => {
      const pDiff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (pDiff !== 0) return pDiff;
      return a.createdAt.getTime() - b.createdAt.getTime();
    });
}

// ── Wait-time analytics ───────────────────────────────────────────────────────

export async function computeWaitTimeStats(
  tenantId: string,
  hospitalId: string,
  queueId?: string,
): Promise<WaitTimeStats> {
  const tokens = await fetchTokens(tenantId, hospitalId, queueId);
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

export async function computeQueueStats(tenantId: string, hospitalId: string): Promise<QueueStats> {
  const tokens = await fetchTokens(tenantId, hospitalId);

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

export async function computeThroughput(
  tenantId: string,
  hospitalId: string,
  hours = 24,
): Promise<ThroughputStats> {
  const since = new Date(Date.now() - hours * 3_600_000);
  const tokens = await fetchTokens(tenantId, hospitalId);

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

export async function computePharmacyStats(tenantId: string, hospitalId: string): Promise<PharmacyStats> {
  const prisma = getPrismaClient();
  const all = await prisma.pharmacyToken.findMany({
    where: { tenantId, hospitalId, deletedAt: null },
    orderBy: [{ createdAt: 'asc' }],
  });

  let dispensedToday = 0;

  for (const pt of all) {
    if (pt.status === 'DISPENSED' && isToday(pt.updatedAt)) {
      dispensedToday++;
    }
  }

  return {
    total: all.length,
    pending: all.filter((pt) => pt.status === 'PENDING').length,
    preparing: all.filter((pt) => pt.status === 'PREPARING').length,
    ready: all.filter((pt) => pt.status === 'READY').length,
    dispensedToday,
    avgDispenseMs: null,
  };
}

/** Predict estimated wait for next token joining the queue. */
export async function estimateWaitTime(tenantId: string, hospitalId: string, queueId?: string): Promise<number> {
  const [stats, queueStats] = await Promise.all([
    computeWaitTimeStats(tenantId, hospitalId, queueId),
    computeQueueStats(tenantId, hospitalId),
  ]);
  if (stats.count === 0) return 0;
  return Math.round(stats.avgWaitMs + queueStats.pendingCount * (stats.avgServiceMs || 60_000));
}
