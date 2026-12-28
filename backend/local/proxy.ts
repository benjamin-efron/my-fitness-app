import { Hono } from 'hono';
import { letLocalPagesIn } from './pages.ts';

/**
 * Passes requests for Cognito on to Moto. It's for web pages: Moto answers a browser's preflight
 * request with an error, so a page can't use it directly.
 */
export function createProxy(moto: string) {
  const proxy = new Hono();
  proxy.post('/', async (c) => {
    const target = c.req.header('X-Amz-Target') ?? '';
    if (!target.startsWith('AWSCognitoIdentityProviderService.')) {
      return c.json({ message: 'This only passes on requests for Cognito.' }, 400);
    }
    const answer = await fetch(moto, {
      method: 'POST',
      headers: {
        'X-Amz-Target': target,
        'Content-Type': c.req.header('Content-Type') ?? 'application/x-amz-json-1.1',
      },
      body: await c.req.text(),
    });
    // Without Moto's other headers. It has its own for letting pages in, and two would clash.
    return new Response(answer.body, {
      status: answer.status,
      headers: { 'Content-Type': answer.headers.get('Content-Type') ?? 'application/json' },
    });
  });
  return letLocalPagesIn(proxy);
}
