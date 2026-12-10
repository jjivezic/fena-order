import { logger } from './logger';

/** Resolves once pino has written everything it has buffered. */
export function flushLogs(): Promise<void> {
  return new Promise<void>((resolve) => logger.flush(() => resolve()));
}

export interface ShutdownOptions {
  /** Process name for the log line, e.g. `api` or `worker`. */
  name: string;
  /** Hard limit for `steps`; a stuck resource must not turn Ctrl+C into a hang. */
  timeoutMs: number;
  /** Runs on the first SIGINT/SIGTERM, most urgent step first. */
  steps: () => Promise<void>;
}

/**
 * Production-style shutdown for a process: the first signal runs `steps`, a second
 * one is ignored, a watchdog bounds the whole thing, and the process then exits
 * explicitly.
 *
 * The explicit exit matters: pg-boss leaves its pool's sockets referenced after
 * `stop()`, so Node would otherwise wait for the pool's idle timeout (~10s) before
 * the process could end, even though all work has already finished.
 */
export function installShutdownHandlers(options: ShutdownOptions): void {
  let shuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, `${options.name} shutting down`);

    const watchdog = setTimeout(() => {
      logger.warn('graceful shutdown timed out, exiting');
      process.exit(1);
    }, options.timeoutMs);
    // Does not keep the event loop alive on its own.
    watchdog.unref();

    await options.steps();

    clearTimeout(watchdog);
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
