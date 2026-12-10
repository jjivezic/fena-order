import type { Db } from './db/prisma';
import type { Mailer } from './mail/mailer';
import type { JobQueue } from './queue/types';

/**
 * Explicit dependencies passed to every service and route module.
 * Tests build the app with a fake queue / fake mailer.
 */
export interface AppContext {
  db: Db;
  queue: JobQueue;
  mailer: Mailer;
}
