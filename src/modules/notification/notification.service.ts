import { logger } from '../../core/logging/logger';

export type NotificationChannel = 'SMS' | 'EMAIL' | 'WHATSAPP' | 'PUSH';
export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';

export type Notification = {
  id: string;
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  channel: NotificationChannel;
  recipient: string;
  subject?: string;
  payload: Record<string, unknown>;
  status: NotificationStatus;
  failureReason?: string;
  scheduledAt?: Date;
  sentAt?: Date;
  createdAt: Date;
  updatedAt: Date;
};

const notificationStore = new Map<string, Notification>();

// ── Enqueue via BullMQ if available ──────────────────────────────────────────

let notificationQueue: import('bullmq').Queue | undefined;

export async function initNotificationQueue(redisUrl: string): Promise<void> {
  try {
    const { Queue } = await import('bullmq');
    const url = new URL(redisUrl);
    notificationQueue = new Queue('notifications', {
      connection: {
        host: url.hostname,
        port: Number(url.port) || 6379,
        password: url.password || undefined,
      },
    });
    logger.info('Notification queue connected to Redis');
  } catch (err) {
    logger.warn({ err }, 'Notification queue unavailable — notifications will not be processed');
  }
}

// ── Service ───────────────────────────────────────────────────────────────────

export function createNotification(params: {
  tenantId: string;
  hospitalId: string;
  branchId?: string;
  channel: NotificationChannel;
  recipient: string;
  subject?: string;
  payload: Record<string, unknown>;
  scheduledAt?: Date;
}): Notification {
  const notification: Notification = {
    id: crypto.randomUUID(),
    ...params,
    status: 'PENDING',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  notificationStore.set(notification.id, notification);

  // Enqueue for async delivery if queue is available
  if (notificationQueue) {
    const delay = params.scheduledAt
      ? Math.max(0, params.scheduledAt.getTime() - Date.now())
      : 0;
    notificationQueue
      .add('send', { notificationId: notification.id }, { delay })
      .catch((err) => logger.warn({ err }, 'Failed to enqueue notification'));
  }

  return notification;
}

export function listNotifications(
  tenantId: string,
  hospitalId: string,
  status?: NotificationStatus,
  channel?: NotificationChannel,
): Notification[] {
  return Array.from(notificationStore.values())
    .filter(
      (n) =>
        n.tenantId === tenantId &&
        n.hospitalId === hospitalId &&
        (status === undefined || n.status === status) &&
        (channel === undefined || n.channel === channel),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function getNotification(id: string, tenantId: string): Notification {
  const n = notificationStore.get(id);
  if (!n || n.tenantId !== tenantId) throw new Error('Notification not found');
  return n;
}

export function markNotificationSent(id: string): void {
  const n = notificationStore.get(id);
  if (n) { n.status = 'SENT'; n.sentAt = new Date(); n.updatedAt = new Date(); }
}

export function markNotificationFailed(id: string, reason: string): void {
  const n = notificationStore.get(id);
  if (n) { n.status = 'FAILED'; n.failureReason = reason; n.updatedAt = new Date(); }
}

/** Test teardown. */
export function clearNotificationStore(): void {
  notificationStore.clear();
}
