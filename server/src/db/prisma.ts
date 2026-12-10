import { PrismaClient } from '@prisma/client';
import { logger } from '../lib/logger';

/**
 * Single Prisma client for the whole process: Express request handlers and the
 * background worker share it, and Prisma manages its own connection pool.
 *
 * Warnings and errors are emitted as events and forwarded to pino instead of
 * letting Prisma print them itself, so every line has the same format and
 * obeys `LOG_LEVEL`.
 */
export const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'warn' },
    { emit: 'event', level: 'error' },
  ],
});

prisma.$on('warn', (event) => {
  logger.warn({ prisma: event.target }, event.message);
});

prisma.$on('error', (event) => {
  logger.error({ prisma: event.target }, event.message);
});

export type Db = PrismaClient;
