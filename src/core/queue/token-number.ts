/**
 * Sequential token-number generator per queue, resetting daily.
 * Format: {prefix}{zero-padded-3-digit-number}, e.g. "A001", "B012".
 */
const counters = new Map<string, number>();

export function generateTokenNumber(queueId: string, prefix = 'A'): string {
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const key = `${queueId}:${today}`;
  const next = (counters.get(key) ?? 0) + 1;
  counters.set(key, next);
  return `${prefix.charAt(0).toUpperCase()}${String(next).padStart(3, '0')}`;
}

/** Reset all counters — used in tests. */
export function resetTokenCounters(): void {
  counters.clear();
}
