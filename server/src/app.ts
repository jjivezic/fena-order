import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import type { AppContext } from './context';
import { AppError } from './domain/errors';
import { createApiRouter } from './http/apiRouter';
import { registerApiDocs } from './http/docs';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestId } from './middleware/requestId';
import { requestLogger } from './middleware/requestLogger';

/**
 * Builds the Express app with every route mounted under /api.
 * Dependencies are injected so tests can provide a fake queue and mailer.
 */
export function buildApp(ctx: AppContext): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(requestId);

  if (env.NODE_ENV !== 'test') {
    app.use(requestLogger);
  }

  // Default security headers for every response. API responses are JSON and are
  // never rendered, so the default (strict) content security policy is enough.
  app.use(helmet());

  // Swagger UI is the only HTML this server produces, and it bootstraps itself with
  // inline script/style, so its policy alone allows inline. The override runs after
  // the global one, which keeps the strict policy for /api.
  if (env.NODE_ENV !== 'production') {
    app.use(
      '/api-docs',
      helmet({
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:'],
          },
        },
      }),
    );
  }

  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()),
      exposedHeaders: ['X-Request-Id'],
    }),
  );

  // Parse JSON, but surface a stable error code instead of body-parser's raw message.
  // body-parser reports failures through the callback, and some versions throw
  // synchronously, so both paths are normalised here.
  const jsonBodyParser = express.json({ limit: '100kb' });
  app.use((req, res, next) => {
    const invalidJson = (): void =>
      next(new AppError('INVALID_JSON', 'Request body is not valid JSON', 400));

    try {
      jsonBodyParser(req, res, (error?: unknown) => {
        if (error) {
          invalidJson();
          return;
        }
        next();
      });
    } catch {
      invalidJson();
    }
  });

  const api = createApiRouter(ctx);

  app.use('/api', api);

  if (env.NODE_ENV !== 'production') {
    registerApiDocs(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
