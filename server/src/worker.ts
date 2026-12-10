import { prisma } from './db/prisma';
import { registerJobHandlers } from './jobs/register';
import { logger } from './lib/logger';
import { flushLogs, installShutdownHandlers } from './lib/shutdown';
import { ConsoleMailer } from './mail/mailer';
import { startQueue } from './queue/pgBossQueue';

/**
 * Background worker. Separate process from the API so that:
 * - API latency is unaffected by email/expiry work
 * - workers can be scaled independently
 * - a restart of either process does not lose queued work (jobs live in Postgres)
 */
async function main(): Promise<void> {
  const { boss, queue } = await startQueue();
  const ctx = { db: prisma, queue, mailer: new ConsoleMailer() };

  await registerJobHandlers(boss, ctx);

  logger.info(
    { queues: ['order.expire', 'email.send', 'order.sweep'] },
    'worker ready',
  );

  // Ctrl+C waits for the job in progress, so nothing is interrupted mid-send.
  installShutdownHandlers({
    name: 'worker',
    timeoutMs: 12_000,
    steps: async () => {
      await boss.stop({ graceful: true, timeout: 10_000 });
      await prisma.$disconnect();
      await flushLogs();
    },
  });
}

main().catch((error) => {
  logger.error({ err: error }, 'worker failed to start');
  process.exitCode = 1;
});
