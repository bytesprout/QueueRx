import { getPrismaClient } from '../db/prisma';

export async function generateTokenNumber(queueId: string, prefix = 'A'): Promise<string> {
  const prisma = getPrismaClient();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const count = await prisma.token.count({ where: { queueId, createdAt: { gte: today } } });
  return `${prefix.charAt(0).toUpperCase()}${String(count + 1).padStart(3, '0')}`;
}

/** No-op in DB mode — kept for backward compatibility with test imports. */
export function resetTokenCounters(): void {
  // no-op: counters are now computed from the database
}
