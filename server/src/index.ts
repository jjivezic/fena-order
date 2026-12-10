import { env } from './config/env';
import { buildApp } from './app';
import { prisma } from './db/prisma';
import { logger } from './lib/logger';
import { flushLogs, installShutdownHandlers } from './lib/shutdown';
import { ConsoleMailer } from './mail/mailer';
import { startQueue } from './queue/pgBossQueue';

async function main(): Promise<void> {
  const { boss, queue } = await startQueue();
  const ctx = { db: prisma, queue, mailer: new ConsoleMailer() };
  const app = buildApp(ctx);

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'api listening');
  });

  // Ctrl+C- stop accepting requests first,
  // let the ones in flight finish, then release the database.
  installShutdownHandlers({
    name: 'api',
    timeoutMs: 8_000,
    steps: async () => {
      const closed = new Promise<void>((resolve) => server.close(() => resolve()));
      // `close()` waits for open connections; idle keep-alive sockets from a browser
      // would hold it until their own timeout, so drop them right away.
      server.closeIdleConnections();
      await closed;

      await boss.stop({ graceful: true, timeout: 5_000 });
      await prisma.$disconnect();
      await flushLogs();
    },
  });
}

main().catch((error) => {
  logger.error({ err: error }, 'api failed to start');
  process.exitCode = 1;
});
