import pino, { type Logger } from 'pino';
import { env } from '../config/env';

const isDevelopment = env.NODE_ENV === 'development';
const isTest = env.NODE_ENV === 'test';

/**
 * One logger shared by the API and the worker.
 *
 * - `LOG_LEVEL` (fatal | error | warn | info | debug | trace | silent) controls
 *   verbosity and is validated by the env schema, so a typo fails at startup with
 *   a clear message instead of inside pino.
 * - In development the output is human-readable (pino-pretty); everywhere else it
 *   is newline-delimited JSON, which is what log collectors expect.
 * - The test run is silenced so suite output stays readable.
 * - Credentials are stripped even if a request object is ever logged.
 *
 * Every call site should prefer a structured object over string interpolation:
 * `logger.info({ orderId, attempt }, 'payment declined')` stays queryable.
 */
export const logger: Logger = pino({
  level: isTest ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.authorization', 'req.headers.cookie'],
    remove: true,
  },
  ...(isDevelopment
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'HH:MM:ss.l',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});
