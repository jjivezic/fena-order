import { Router } from 'express';
import type { AppContext } from '../context';
import { httpModules } from '../modules';

/**
 * Registry of the HTTP API surface.
 *
 * The module table lives in `src/modules/index.ts`; this file only turns it into
 * an Express router: skip disabled rows, attach module-level middleware, mount the
 * router under its prefix. Mount order follows the table, which matters when two
 * modules share a prefix.
 */
export function createApiRouter(ctx: AppContext): Router {
  const api = Router();

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  for (const module of httpModules) {
    if (module.enabled === false) continue;

    const guards = module.middleware ? module.middleware(ctx) : [];
    api.use(module.path, ...guards, module.createRouter(ctx));
  }

  return api;
}
