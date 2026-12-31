import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { type AddressInfo } from 'node:net';
import { text } from 'node:stream/consumers';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { checkPoolToken, tokenFor } from '../src/testing/tokens.ts';
import { letLocalPagesIn } from './pages.ts';
import { createProxy } from './proxy.ts';

const PAGE = 'http://localhost:8081';
const SIGN_IN = 'AWSCognitoIdentityProviderService.InitiateAuth';
const REFRESH = 'AWSCognitoIdentityProviderService.GetTokensFromRefreshToken';

const TOKENS = { AccessToken: 'access', IdToken: 'id', ExpiresIn: 3600, TokenType: 'Bearer' };
const REFUSAL = '{"__type":"NotAuthorizedException","message":"Refresh Token has been revoked"}';
const HTML = '<!doctype html><title>500 Internal Server Error</title>';

// How the stand-in for Moto answers a refresh, by refresh token. Like Moto, it never sends one back.
const refreshes: Record<string, { status: number; type?: string; body: string }> = {
  good: { status: 200, body: JSON.stringify({ AuthenticationResult: TOKENS }) },
  revoked: { status: 400, body: REFUSAL },
  crash: { status: 500, type: 'text/html; charset=utf-8', body: HTML },
  challenge: { status: 200, body: '{"ChallengeName":"SMS_MFA"}' },
  tokenless: { status: 200, body: '{"AuthenticationResult":{"TokenType":"Bearer"}}' },
  garbled: { status: 200, body: 'private-token' },
};

function refreshAnswer(body: string) {
  if (!body.includes('REFRESH_TOKEN_AUTH')) return undefined;
  const { AuthParameters } = JSON.parse(body) as { AuthParameters: { REFRESH_TOKEN: string } };
  return refreshes[AuthParameters.REFRESH_TOKEN];
}

// Stands in for Moto. Like Moto, it adds its own CORS header. It refuses a body that says to.
const received: { headers: IncomingHttpHeaders; body: string }[] = [];
const moto = createServer((request, response) => {
  void text(request).then((body) => {
    received.push({ headers: request.headers, body });
    const refresh = refreshAnswer(body);
    response.writeHead(refresh?.status ?? (body.includes('wrong') ? 400 : 200), {
      'Content-Type': refresh?.type ?? 'application/x-amz-json-1.1',
      'Access-Control-Allow-Origin': '*',
    });
    response.end(refresh?.body ?? `{"received":${body}}`);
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

const refresh = (body: string) => send(body, { 'X-Amz-Target': REFRESH });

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

test('the proxy refreshes tokens the way Moto can, and gives back the refresh token', async () => {
  const response = await refresh(
    JSON.stringify({ ClientId: 'app', RefreshToken: 'good', ClientMetadata: { a: 'b' } }),
  );

  expect(received).toMatchObject([
    { headers: { 'x-amz-target': SIGN_IN, 'content-type': 'application/x-amz-json-1.1' } },
  ]);
  expect(JSON.parse(received[0]?.body ?? '')).toEqual({
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: 'app',
    AuthParameters: { REFRESH_TOKEN: 'good' },
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe('application/x-amz-json-1.1');
  expect(response.headers.get('access-control-allow-origin')).toBe(PAGE);
  expect(await response.json()).toEqual({
    AuthenticationResult: { ...TOKENS, RefreshToken: 'good' },
  });
});

test.each([
  ['revoked', 400, 'application/x-amz-json-1.1', REFUSAL],
  ['crash', 500, 'text/html; charset=utf-8', HTML],
])(
  'the proxy gives back an answer to a refresh that is not a success unchanged: %s',
  async (RefreshToken, status, type, body) => {
    const response = await refresh(JSON.stringify({ ClientId: 'app', RefreshToken }));

    expect(response.status).toBe(status);
    expect(response.headers.get('content-type')).toBe(type);
    expect(response.headers.get('access-control-allow-origin')).toBe(PAGE);
    expect(await response.text()).toBe(body);
  },
);

test.each(['challenge', 'tokenless', 'garbled'])(
  'a refresh that Moto answers without an access token is not a success: %s',
  async (RefreshToken) => {
    const printed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await refresh(JSON.stringify({ ClientId: 'app', RefreshToken }));
    const output = printed.mock.calls.flat().map(String).join('\n');
    printed.mockRestore();

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('AuthenticationResult');
    // An error from JSON.parse would quote the answer, which could have a token in it.
    expect(output).not.toContain('private-token');
  },
);

test.each([
  ['not JSON', 'private-token'],
  ['null', 'null'],
  ['no refresh token', '{"ClientId":"private-token"}'],
  ['an empty refresh token', '{"ClientId":"private-token","RefreshToken":""}'],
  ['a refresh token that is not text', '{"ClientId":"private-token","RefreshToken":1}'],
  ['no client ID', '{"RefreshToken":"private-token"}'],
])('the proxy refuses to refresh without what it needs: %s', async (_, body) => {
  const response = await refresh(body);

  expect(response.status).toBe(400);
  expect(response.headers.get('access-control-allow-origin')).toBe(PAGE);
  const answer = await response.text();
  expect(JSON.parse(answer)).toMatchObject({ __type: 'InvalidParameterException' });
  expect(answer).not.toContain('private-token');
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
