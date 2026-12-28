import { afterEach, beforeEach, expect, type MockInstance, test, vi } from 'vitest';
import { createApp } from './app.ts';
import { cognitoTokens } from './sign-in.ts';
import {
  bytes,
  checkPoolToken,
  expiredTokenFor,
  newKey,
  POOL,
  poolKeys,
  tokenFor,
} from './testing/tokens.ts';

const app = createApp(checkPoolToken());

const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

/** Everything the sender of a request can see. */
const answer = async (response: Response) => ({
  status: response.status,
  headers: Object.fromEntries(response.headers),
  body: await response.text(),
});

const REFUSAL = {
  status: 401,
  headers: { 'content-type': 'application/json', 'www-authenticate': 'Bearer' },
  body: '{"error":"Sign in first."}',
};

let printed: MockInstance[];
beforeEach(() => {
  printed = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});
const output = () =>
  printed.flatMap(({ mock }) => mock.calls.flat().map((part) => String(part))).join('\n');

test('GET /me gives each person their own ID', async () => {
  for (const id of ['sam', 'alex']) {
    const response = await app.request('/me', bearer(tokenFor(id)));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id });
  }
});

test('claiming to be someone else changes nothing', async () => {
  const response = await app.request('/me?id=alex&userId=alex&sub=alex', {
    headers: { ...bearer(tokenFor('sam')).headers, 'X-User-Id': 'alex', Cookie: 'userId=alex' },
  });

  expect(await response.json()).toEqual({ id: 'sam' });
});

test('the name of the scheme can be in any case, as HTTP says', async () => {
  const response = await app.request('/me', {
    headers: { Authorization: `bearer ${tokenFor('sam')}` },
  });

  expect(response.status).toBe(200);
});

test.each<[string, Record<string, string>]>([
  ['no Authorization', {}],
  ['an empty one', { Authorization: '' }],
  ['another scheme', { Authorization: 'Basic c2FtOnNhbQ==' }],
  ['no token', { Authorization: 'Bearer' }],
  ['only a space after it', { Authorization: 'Bearer ' }],
  ['two tokens', { Authorization: `Bearer ${tokenFor('sam')} ${tokenFor('sam')}` }],
  ['a token without its scheme', { Authorization: tokenFor('sam') }],
  ['something unreadable', { Authorization: 'Bearer hello' }],
  ['a forged token', bearer(tokenFor('sam', { key: newKey().privateKey })).headers],
  ['an expired token', bearer(expiredTokenFor('sam')).headers],
])('every refusal is exactly the same: %s', async (_, headers) => {
  expect(await answer(await app.request('/me', { headers }))).toEqual(REFUSAL);
});

test.each<[string, () => Promise<ArrayBuffer>]>([
  ['nothing answers', () => Promise.reject(new Error('No connection'))],
  ['a web page', () => Promise.resolve(bytes('<h1>Sign in to the Wi-Fi</h1>'))],
  ['JSON without keys', () => Promise.resolve(bytes('{}'))],
])("it says to try again when it can't get the keys, and recovers: %s", async (_, keys) => {
  const fetch = vi.fn(poolKeys.fetch).mockImplementationOnce(keys);
  const waiting = createApp(cognitoTokens(POOL, { fetch }));
  const token = tokenFor('sam');

  const failed = await waiting.request('/me', bearer(token));
  expect(failed.status).toBe(503);
  expect(await failed.json()).toEqual({
    error: "Can't check who's signed in right now. Try again soon.",
  });
  expect(output()).toContain('COGNITO_USER_POOL_ID');
  for (const part of [...token.split('.'), 'sam']) expect(output()).not.toContain(part);

  expect((await waiting.request('/me', bearer(token))).status).toBe(200);
});

test('an error nobody thought of is the same refusal, and is not printed', async () => {
  const broken = createApp((token) => Promise.reject(new Error(`Something odd in ${token}`)));

  expect(await answer(await broken.request('/me', bearer('private-token')))).toEqual(REFUSAL);
  expect(output()).toBe('');
});

test('nothing is printed about a refused token', async () => {
  await app.request('/me', bearer(expiredTokenFor('sam')));
  await app.request('/me', bearer(tokenFor('sam', { key: newKey().privateKey })));

  expect(output()).toBe('');
});

test('a new route that forgot about signing in is refused, and does nothing', async () => {
  const withNewRoute = createApp(checkPoolToken());
  const ran = vi.fn();
  withNewRoute.post('/new', (c) => {
    ran();
    return c.json({ userId: c.get('userId') });
  });

  const refused = await withNewRoute.request('/new', { method: 'POST' });
  expect(await answer(refused)).toEqual(REFUSAL);
  expect(ran).not.toHaveBeenCalled();

  const allowed = await withNewRoute.request('/new', {
    method: 'POST',
    ...bearer(tokenFor('sam')),
  });
  expect(await allowed.json()).toEqual({ userId: 'sam' });
});

test('a path that does not exist is a 404 only for someone signed in', async () => {
  expect(await answer(await app.request('/nothing-here'))).toEqual(REFUSAL);
  expect((await app.request('/nothing-here', bearer(tokenFor('sam')))).status).toBe(404);
});

test.each([
  ['no token', {}],
  ['a bad token', bearer('hello')],
])('GET /health says the backend is up, with %s', async (_, request) => {
  const response = await app.request('/health', request);

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test.each([
  ['POST', '/health'],
  ['OPTIONS', '/health'],
  ['GET', '/health/'],
  ['GET', '//health'],
  ['GET', '/HEALTH'],
])('only that exact request is open: %s %s', async (method, path) => {
  const response = await app.request(`http://localhost${path}`, { method });

  expect(await answer(response)).toEqual(REFUSAL);
});

test('every route except GET /health needs someone signed in', async () => {
  const routes = app.routes
    .filter(({ method }) => method !== 'ALL')
    .filter(({ method, path }) => `${method} ${path}` !== 'GET /health');
  expect(routes).not.toEqual([]);

  for (const { method, path } of routes) {
    expect(await answer(await app.request(path, { method }))).toEqual(REFUSAL);
  }
});

test('web pages from other addresses get no permission from the browser', async () => {
  const headers = { Origin: 'https://example.com', 'Access-Control-Request-Method': 'GET' };
  const responses = [
    await app.request('/me', { method: 'OPTIONS', headers }),
    await app.request('/me', { headers: { ...headers, ...bearer(tokenFor('sam')).headers } }),
    await app.request('/health', { headers }),
  ];

  for (const response of responses) {
    const names = [...response.headers.keys()];
    expect(names.filter((name) => name.startsWith('access-control-'))).toEqual([]);
  }
});
