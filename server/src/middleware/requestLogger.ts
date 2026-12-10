import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';

/**
 * One structured line per request, written when the response finishes so the
 * status code and duration are known. The request id ties the line to every other
 * log produced for the same request.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startedAt = Date.now();

  res.on('finish', () => {
    logger.info(
      {
        requestId: typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined,
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
        ip: req.ip,
      },
      'request completed',
    );
  });

  next();
}
