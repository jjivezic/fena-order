import PgBoss from 'pg-boss';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { QUEUE_NAMES, type JobQueue } from './types';

/**
 * pg-boss implementation: jobs are persisted in the same PostgreSQL database as
 * the order data (schema `pgboss`), so a job survives process restarts and can
 * be enqueued with the same durability guarantees as the writethat produced it.
 */
export class PgBossQueue implements JobQueue {
  constructor(private readonly boss: PgBoss, private readonly maxAttempts: number) {}

  async enqueueOrderExpiry(orderId: string, expiresAt: Date): Promise<void> {
    const delaySeconds = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));

    await this.boss.send(
      QUEUE_NAMES.ORDER_EXPIRE,
      { orderId },
      {
        startAfter: delaySeconds,
        // One pending expiry job per order; the DB status check keeps it idempotent.
        singletonKey: orderId,
        retryLimit: 3,
        retryDelay: 60,
        retryBackoff: true,
      },
    );
  }

  async enqueueNotification(notificationId: string): Promise<void> {
    await this.boss.send(
      QUEUE_NAMES.EMAIL_SEND,
      { notificationId },
      {
        // Dedupe: while a job for this notification is pending/active, no second job is created.
        singletonKey: notificationId,
        retryLimit: this.maxAttempts,
        retryDelay: 60,
        retryBackoff: true,
        expireInSeconds: 60,
      },
    );
  }
}

export function createBoss(): PgBoss {
  return new PgBoss({
    connectionString: env.DATABASE_URL,
    schema: env.JOBS_SCHEMA,
  });
}

export async function startQueue(): Promise<{ boss: PgBoss; queue: JobQueue }> {
  const boss = createBoss();

  boss.on('error', (error: unknown) => {
    logger.error({ err: error }, 'pg-boss error');
  });

  await boss.start();

  return { boss, queue: new PgBossQueue(boss, env.NOTIFICATION_MAX_ATTEMPTS) };
}
