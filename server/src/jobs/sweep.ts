import type { AppContext } from '../context';
import { expireOrder } from './expireOrder';

export interface SweepSummary {
  expired: number;
  requeued: number;
}

/**
 * Safety net that runs on a cron schedule (every minute).
 *
 * 1. Expires orders whose deadline passed but whose delayed job was lost
 *    (e.g. the queue was unavailable when the order was created).
 * 2. Re-enqueues notifications that were persisted but never picked up
 *    (e.g. the API crashed between the DB commit and the enqueue call).
 *
 * Both steps are idempotent, so running them from several instances is safe in
 * combination with the database guards used by each handler.
 */
export async function sweepExpiredOrders(db: AppContext['db'], limit = 100): Promise<number> {
  const overdue = await db.order.findMany({
    where: { status: 'PENDING', expiresAt: { lt: new Date() } },
    select: { id: true },
    orderBy: { expiresAt: 'asc' },
    take: limit,
  });

  let expired = 0;
  for (const { id } of overdue) {
    const result = await expireOrder(db, id);
    if (result === 'EXPIRED') expired += 1;
  }

  return expired;
}

export async function requeueLostNotifications(
  db: AppContext['db'],
  queue: AppContext['queue'],
  options: { olderThanMs?: number; limit?: number } = {},
): Promise<number> {
  const olderThanMs = options.olderThanMs ?? 120_000;
  const limit = options.limit ?? 100;

  const candidates = await db.notification.findMany({
    where: {
      status: 'QUEUED',
      attempts: 0,
      enqueuedAt: { lt: new Date(Date.now() - olderThanMs) },
    },
    select: { id: true },
    orderBy: { enqueuedAt: 'asc' },
    take: limit,
  });

  for (const candidate of candidates) {
    await queue.enqueueNotification(candidate.id);
  }

  return candidates.length;
}

export async function runSweep(ctx: AppContext): Promise<SweepSummary> {
  const expired = await sweepExpiredOrders(ctx.db);
  const requeued = await requeueLostNotifications(ctx.db, ctx.queue);
  return { expired, requeued };
}
