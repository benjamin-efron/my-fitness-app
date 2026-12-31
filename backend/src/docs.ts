/**
 * Docs for the backend's routes, generated from how each one is described in app.ts.
 *
 * They're only for this computer. index.ts loads this file when DOCS is on, and the packages it
 * uses are only for development, so the Docker image doesn't have them.
 */
import { type OpenAPIHono } from '@hono/zod-openapi';
import { Scalar } from '@scalar/hono-api-reference';
import { createMarkdownFromOpenApi } from '@scalar/openapi-to-markdown';
import { Hono } from 'hono';
import { type SignedIn } from './sign-in.ts';

const CDN = 'https://cdn.jsdelivr.net';

/** The OpenAPI spec. The address is where the backend is running, so its examples can be pasted. */
export function describeApi(app: OpenAPIHono<SignedIn>, address: string) {
  return app.getOpenAPI31Document({
    openapi: '3.1.0',
    info: { title: 'SimpleFitness backend', version: '1.0.0' },
    servers: [{ url: address }],
  });
}

/** The backend with its docs added: a page for people, the OpenAPI spec, and Markdown for agents. */
export function withDocs(app: OpenAPIHono<SignedIn>) {
  const docs = new Hono();

  docs.get('/docs/openapi.json', (c) => c.json(describeApi(app, new URL(c.req.url).origin)));
  docs.get('/llms.txt', async (c) => {
    // As JSON, because the two libraries' types for a spec don't quite match.
    const spec = describeApi(app, new URL(c.req.url).origin);
    return c.text(await createMarkdownFromOpenApi(JSON.stringify(spec)));
  });

  // Scalar's page runs code from a CDN, so the browser only lets it send requests to the backend.
  docs.use('/docs', async (c, next) => {
    await next();
    c.header(
      'Content-Security-Policy',
      `default-src 'self' 'unsafe-inline' data: ${CDN}; connect-src 'self'; form-action 'self'`,
    );
  });
  docs.get(
    '/docs',
    Scalar({
      pageTitle: 'SimpleFitness backend',
      url: '/docs/openapi.json',
      // An exact version, so the page can't change by itself.
      cdn: `${CDN}/npm/@scalar/api-reference@1.89.0`,
      // Leave out what Scalar adds on localhost, and anything that uses its servers or other companies'.
      agent: { disabled: true },
      hideOpenInAiLinks: true,
      showDeveloperTools: 'never',
      telemetry: false,
      hideClientButton: true,
    }),
  );
  // Last, because it refuses everything it doesn't know from anyone who isn't signed in.
  docs.route('/', app);
  return docs;
}
