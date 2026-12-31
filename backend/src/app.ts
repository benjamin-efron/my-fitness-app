import { httpInstrumentationMiddleware } from '@hono/otel';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { routePath } from 'hono/route';
import { type CheckToken, requireSignIn, type SignedIn } from './sign-in.ts';

/** What anyone can use without signing in. Everything else is refused, even if it doesn't exist. */
const OPEN = new Set(['GET /health']);

const problem = (description: string) => ({
  description,
  content: { 'application/json': { schema: z.object({ error: z.string() }) } },
});

/** For the description of every route that needs someone signed in, which is all but OPEN. */
const signedIn = {
  security: [{ bearer: [] }],
  responses: {
    401: problem('Nobody is signed in, or their access token is no longer valid'),
    503: problem("The backend can't check who's signed in right now, so try again soon"),
  },
};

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

const me = createRoute({
  method: 'get',
  path: '/me',
  summary: "Find out who's signed in",
  security: signedIn.security,
  responses: {
    200: {
      description: "Who's signed in",
      content: {
        'application/json': {
          schema: z.object({
            id: z.string().openapi({ description: 'The ID that Cognito gave them' }),
          }),
        },
      },
    },
    ...signedIn.responses,
  },
});

/**
 * The backend's routes, for people whose tokens `checkToken` accepts. Starting a server is
 * index.ts's job, so tests can call these without one.
 */
export function createApp(checkToken: CheckToken) {
  const app = new OpenAPIHono<SignedIn>();

  // Records each request, once telemetry.ts has started. It comes first, so it covers everything.
  // The last match is the route itself. By itself, the library finds its own `/*` with Hono 5.
  app.use(
    httpInstrumentationMiddleware({
      getRoute: (c) => routePath(c, -1),
      spanNameFactory: (c) => `${c.req.method} ${routePath(c, -1)}`,
    }),
  );
  // Before every route, so one that forgets about signing in is refused.
  app.use(requireSignIn(checkToken, OPEN));

  app.openAPIRegistry.registerComponent('securitySchemes', 'bearer', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'The access token that Cognito gives someone when they sign in',
  });

  app.openapi(health, (c) => c.json({ status: 'ok' as const }, 200));
  app.openapi(me, (c) => c.json({ id: c.get('userId') }, 200));

  return app;
}
