import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { type AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { checkPoolToken, tokenFor } from '../src/testing/tokens.ts';
import { letLocalPagesIn } from './pages.ts';
import { createProxy } from './proxy.ts';

const PAGE = 'http://localhost:8081';
const SIGN_IN = 'AWSCognitoIdentityProviderService.InitiateAuth';

// Stands in for Moto. Like Moto, it adds its own CORS header. It refuses a body that says to.
const received: { headers: IncomingHttpHeaders; body: string }[] = [];
const moto = createServer((request, response) => {
  void text(request).then((body) => {
    received.push({ headers: request.headers, body });
    response.writeHead(body.includes('wrong') ? 400 : 200, {
      'Content-Type': 'application/x-amz-json-1.1',
      'Access-Control-Allow-Origin': '*',
    });
    response.end(`{"received":${body}}`);
  });
});

let proxy: ReturnType<typeof createProxy>;
beforeAll(async () => {
  await once(moto.listen(0, '127.0.0.1'), 'listening');
  proxy = createProxy(`http://127.0.0.1:${String((moto.address() as AddressInfo).port)}`);
});
beforeEach(() => {
  received.length = 0;
});
afterAll(() => {
  moto.close();
});

const backend = letLocalPagesIn(createApp(checkPoolToken()));

const send = (body: string, headers: Record<string, string> = { 'X-Amz-Target': SIGN_IN }) =>
  proxy.request('/', {
    method: 'POST',
    headers: { Origin: PAGE, 'Content-Type': 'application/x-amz-json-1.1', ...headers },
    body,
  });

const preflight = (origin: string, method: string, headers: string) => ({
  method: 'OPTIONS',
  headers: {
    Origin: origin,
    'Access-Control-Request-Method': method,
    'Access-Control-Request-Headers': headers,
  },
});

test('the proxy answers a preflight itself', async () => {
  const response = await proxy.request('/', preflight(PAGE, 'POST', 'content-type,x-amz-target'));

  expect(response.status).toBe(204);
  expect(response.headers.get('access-control-allow-origin')).toBe(PAGE);
  expect(response.headers.get('access-control-allow-methods')).toContain('POST');
  expect(response.headers.get('access-control-allow-headers')).toBe('content-type,x-amz-target');
  expect(received).toEqual([]);
});

test.each([
  ['{"password":"right"}', 200],
  ['{"password":"wrong"}', 400],
])("the proxy passes on a request and gives back Moto's answer: %s", async (body, status) => {
  const response = await send(body);

  expect(received).toMatchObject([
    { body, headers: { 'x-amz-target': SIGN_IN, 'content-type': 'application/x-amz-json-1.1' } },
  ]);
  expect(response.status).toBe(status);
  expect(response.headers.get('content-type')).toBe('application/x-amz-json-1.1');
  // Two would be joined with a comma, and a browser refuses that.
  expect(response.headers.get('access-control-allow-origin')).toBe(PAGE);
  expect(await response.text()).toBe(`{"received":${body}}`);
});

test.each([
  ['another service', { 'X-Amz-Target': 'DynamoDB_20120810.ListTables' }],
  ['no target', { 'X-Other': 'x' }],
])('the proxy refuses anything that is not for Cognito: %s', async (_, headers) => {
  expect((await send('{}', headers)).status).toBe(400);
  expect(received).toEqual([]);
});

test('the proxy only passes on a POST to /', async () => {
  const headers = { 'X-Amz-Target': SIGN_IN };

  expect((await proxy.request('/', { headers })).status).toBe(404);
  expect((await proxy.request('/moto-api/reset', { method: 'POST', headers })).status).toBe(404);
  expect(received).toEqual([]);
});

test.each(['https://example.com', 'http://localhost.example.com', 'null'])(
  'neither lets in a page from %s',
  async (origin) => {
    const token = { Origin: origin, Authorization: `Bearer ${tokenFor('sam')}` };
    const responses = [
      await proxy.request('/', preflight(origin, 'POST', 'x-amz-target')),
      await send('{}', { Origin: origin, 'X-Amz-Target': SIGN_IN }),
      await backend.request('/me', preflight(origin, 'GET', 'authorization')),
      await backend.request('/me', { headers: token }),
    ];

    for (const response of responses) {
      expect(response.headers.has('access-control-allow-origin')).toBe(false);
    }
  },
);

test.each([PAGE, 'http://127.0.0.1:19006', 'http://localhost'])(
  'a page from %s can use the backend, and read its refusals',
  async (origin) => {
    const asked = await backend.request('/me', preflight(origin, 'GET', 'authorization'));
    expect(asked.status).toBe(204);
    expect(asked.headers.get('access-control-allow-origin')).toBe(origin);
    expect(asked.headers.get('access-control-allow-headers')).toBe('authorization');

    const headers = { Origin: origin };
    const refused = await backend.request('/me', { headers });
    expect(refused.status).toBe(401);
    expect(refused.headers.get('access-control-allow-origin')).toBe(origin);

    const allowed = await backend.request('/me', {
      headers: { ...headers, Authorization: `Bearer ${tokenFor('sam')}` },
    });
    expect(await allowed.json()).toEqual({ id: 'sam' });
    expect(allowed.headers.get('access-control-allow-origin')).toBe(origin);
  },
);
