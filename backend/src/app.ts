import { httpInstrumentationMiddleware } from '@hono/otel';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { routePath } from 'hono/route';

/** The backend's routes. Starting a server is index.ts's job, so tests can call these without one. */
export const app = new OpenAPIHono();

// Records each request, once telemetry.ts has started. It comes first, so it covers everything.
// The last match is the route itself. By itself, the library finds its own `/*` with Hono 5.
app.use(
  httpInstrumentationMiddleware({
    getRoute: (c) => routePath(c, -1),
    spanNameFactory: (c) => `${c.req.method} ${routePath(c, -1)}`,
  }),
);

const health = createRoute({
  method: 'get',
  path: '/health',
  summary: 'Check that the backend is up',
  responses: {
    200: {
      description: 'The backend is up',
      content: { 'application/json': { schema: z.object({ status: z.literal('ok') }) } },
    },
  },
});

app.openapi(health, (c) => c.json({ status: 'ok' as const }, 200));
