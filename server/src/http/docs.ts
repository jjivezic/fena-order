import type { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { getOpenApiDocument } from './openapi';

/**
 * Swagger UI for local development. Mounted outside production only.
 * The document is generated from the Zod schemas on first request.
 */
export function registerApiDocs(app: Express): void {
  app.get('/api-docs/openapi.json', (_req, res) => {
    res.json(getOpenApiDocument());
  });

  app.use(
    '/api-docs',
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      customSiteTitle: 'Fena Orders API',
      swaggerOptions: { url: '/api-docs/openapi.json' },
    }),
  );
}
