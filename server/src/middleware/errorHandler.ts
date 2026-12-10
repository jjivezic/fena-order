import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError, type ZodIssue } from 'zod';
import { AppError, type ErrorDetails } from '../domain/errors';
import { logger } from '../lib/logger';

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: ErrorDetails;
  };
}

export function errorPayload(code: string, message: string, details?: ErrorDetails): ErrorBody {
  return {
    error: {
      code,
      message,
      ...(details === undefined ? {} : { details }),
    },
  };
}

/**
 * Zod issues carry library internals (`code`, `type`, `unionErrors`) that change
 * between Zod versions. Only `field` + `message` are part of this API's contract.
 */
function normalizeIssues(issues: ZodIssue[]): Array<{ field: string; message: string }> {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : '(body)',
    message: issue.message,
  }));
}

export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json(errorPayload('NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
};

/**
 * Single error boundary for every route.
 *
 * Express 5 forwards rejected promises from async handlers here automatically,
 * so route handlers do not need try/catch blocks.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    res
      .status(400)
      .json(
        errorPayload('VALIDATION_ERROR', 'Request validation failed', normalizeIssues(error.issues)),
      );
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json(errorPayload(error.code, error.message, error.details));
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json(errorPayload('CONFLICT', 'The resource already exists'));
      return;
    }
    if (error.code === 'P2025') {
      res.status(404).json(errorPayload('NOT_FOUND', 'The resource does not exist'));
      return;
    }
    if (error.code === 'P2003') {
      res
        .status(409)
        .json(errorPayload('CONFLICT', 'The referenced record does not exist or is in use'));
      return;
    }
  }

  // Malformed JSON body rejected by express.json() (body-parser tags these).
  const bodyParserType = (error as { type?: unknown }).type;
  if (bodyParserType === 'entity.parse.failed' || (error instanceof SyntaxError && 'body' in error)) {
    res.status(400).json(errorPayload('INVALID_JSON', 'Request body is not valid JSON'));
    return;
  }

  // Body too large and other client errors raised by Express middleware.
  const status = (error as { status?: unknown }).status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res
      .status(status)
      .json(errorPayload('BAD_REQUEST', error instanceof Error ? error.message : 'Bad request'));
    return;
  }

  logger.error(
    { err: error, requestId: res.locals.requestId as string | undefined },
    'unhandled error',
  );
  res.status(500).json(errorPayload('INTERNAL_ERROR', 'An unexpected error occurred'));
};
