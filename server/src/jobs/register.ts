import type PgBoss from 'pg-boss';
import { env } from '../config/env';
import type { AppContext } from '../context';
import { QUEUE_NAMES } from '../queue/types';
import { expireOrder } from './expireOrder';
import { processNotification } from './processNotification';
import { runSweep } from './sweep';

/** Wires queue names to handlers and registers the periodic sweeper. */
export async function registerJobHandlers(boss: PgBoss, ctx: AppContext): Promise<void> {
  await boss.work<{ orderId: string }>(QUEUE_NAMES.ORDER_EXPIRE, async (job) => {
    await expireOrder(ctx.db, job.data.orderId);
  });

  await boss.work<{ notificationId: string }>(QUEUE_NAMES.EMAIL_SEND, async (job) => {
    await processNotification(
      ctx.db,
      ctx.mailer,
      job.data.notificationId,
      env.NOTIFICATION_MAX_ATTEMPTS,
    );
  });

  await boss.work(QUEUE_NAMES.ORDER_SWEEP, async () => {
    await runSweep(ctx);
  });

  // pg-boss keeps this schedule persistent and de-duplicates it across restarts.
  await boss.schedule(QUEUE_NAMES.ORDER_SWEEP, '* * * * *', {}, { retryLimit: 1 });
}
