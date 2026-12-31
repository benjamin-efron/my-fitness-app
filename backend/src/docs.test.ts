import { expect, test } from 'vitest';
import { createApp } from './app.ts';
import { describeApi, withDocs } from './docs.ts';
import { checkPoolToken } from './testing/tokens.ts';

const app = createApp(checkPoolToken());
const docs = withDocs(app);

test('every route is in the docs', () => {
  const { paths = {} } = describeApi(app, 'http://localhost');
  const documented = Object.entries(paths).flatMap(([path, methods]) =>
    Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
  );
  // Hono writes a parameter as `:id`, and OpenAPI as `{id}`. ALL is middleware, not a route.
  const routes = app.routes
    .filter(({ method }) => method !== 'ALL')
    .map(({ method, path }) => `${method} ${path.replaceAll(/:(\w+)/g, '{$1}')}`);

  expect(new Set(documented)).toEqual(new Set(routes));
});

// Without `required: true`, a request with no body skips the check and still reaches the route.
test('every request body is required', () => {
  const optional = Object.entries(describeApi(app, 'http://localhost').paths ?? {}).flatMap(
    ([path, methods]) =>
      Object.entries(methods as Record<string, { requestBody?: { required?: boolean } }>)
        .filter(([, { requestBody }]) => requestBody && requestBody.required !== true)
        .map(([method]) => `${method.toUpperCase()} ${path}`),
  );

  expect(optional).toEqual([]);
});

test('the docs say that every route except GET /health needs a token', () => {
  const spec = describeApi(app, 'http://localhost');
  const open = Object.entries(spec.paths ?? {}).flatMap(([path, methods]) =>
    Object.entries(methods as Record<string, { security?: unknown[] }>)
      .filter(([, { security }]) => !security?.length)
      .map(([method]) => `${method.toUpperCase()} ${path}`),
  );

  expect(open).toEqual(['GET /health']);
  expect(spec.components?.securitySchemes).toMatchObject({
    bearer: { type: 'http', scheme: 'bearer' },
  });
});

test('with the docs added, only they and GET /health are open', async () => {
  for (const path of ['/health', '/docs', '/docs/openapi.json', '/llms.txt']) {
    expect((await docs.request(path)).status).toBe(200);
  }
  for (const path of ['/me', '/docs/nothing-here', '/nothing-here']) {
    expect((await docs.request(path)).status).toBe(401);
  }
});

test('GET /docs/openapi.json is the OpenAPI spec', async () => {
  const response = await docs.request('/docs/openapi.json');

  expect(await response.json()).toMatchObject({
    openapi: '3.1.0',
    servers: [{ url: 'http://localhost' }],
    paths: { '/health': {} },
  });
});

test('GET /llms.txt describes the routes as Markdown', async () => {
  const response = await docs.request('/llms.txt');

  expect(response.headers.get('content-type')).toMatch('text/plain');
  expect(await response.text()).toContain('/health');
});

test('GET /docs is a page that can only send requests to the backend', async () => {
  const response = await docs.request('/docs');

  expect(response.headers.get('content-type')).toMatch('text/html');
  expect(response.headers.get('content-security-policy')).toContain("connect-src 'self'");
});
