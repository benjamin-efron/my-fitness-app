import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';

/** The backend's routes. Starting a server is index.ts's job, so tests can call these without one. */
export const app = new OpenAPIHono();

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
