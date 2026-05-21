/**
 * Notification worker — standalone process.
 * Start with: node dist/workers/notification.worker.js
 * Requires REDIS_URL to be set.
 */
import { Worker } from 'bullmq';
import { logger } from '../core/logging/logger';
import { markNotificationSent, markNotificationFailed } from '../modules/notification/notification.service';

const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';

async function sendNotification(
  channel: string,
  recipient: string,
  payload: Record<string, unknown>,
): Promise<void> {
  // Stub implementations — replace with actual provider SDKs
  switch (channel) {
    case 'SMS':
      logger.info({ channel, recipient }, 'SMS stub: would send via Twilio/SNS');
      break;
    case 'EMAIL':
      logger.info({ channel, recipient }, 'Email stub: would send via SES/SendGrid');
      break;
    case 'WHATSAPP':
      logger.info({ channel, recipient }, 'WhatsApp stub: would send via 360Dialog/Twilio');
      break;
    case 'PUSH':
      logger.info({ channel, recipient }, 'Push stub: would send via FCM/APNS');
      break;
    default:
      throw new Error(`Unknown notification channel: ${channel}`);
  }
  void payload;
}

async function startWorker(): Promise<void> {
  const url = new URL(REDIS_URL);
  const connection = {
    host: url.hostname,
    port: Number(url.port) || 6379,
    password: url.password || undefined,
  };

  const worker = new Worker(
    'notifications',
    async (job) => {
      const { notificationId } = job.data as { notificationId: string };
      logger.info({ notificationId }, 'Processing notification');

      try {
        const { channel, recipient, payload } = job.data as {
          channel?: string;
          recipient?: string;
          payload?: Record<string, unknown>;
        };

        await sendNotification(
          channel ?? 'EMAIL',
          recipient ?? 'unknown',
          payload ?? {},
        );

        markNotificationSent(notificationId);
        logger.info({ notificationId }, 'Notification sent');
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        markNotificationFailed(notificationId, reason);
        logger.error({ notificationId, reason }, 'Notification failed');
        throw err; // BullMQ will retry based on job options
      }
    },
    { connection, concurrency: 5 },
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Notification job permanently failed');
  });

  logger.info('Notification worker started');
}

startWorker().catch((err) => {
  logger.fatal({ err }, 'Failed to start notification worker');
  process.exit(1);
});
