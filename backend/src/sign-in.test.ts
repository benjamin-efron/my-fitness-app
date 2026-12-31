import { createHmac } from 'node:crypto';
import { expect, test, vi } from 'vitest';
import { cognitoTokens, KeysUnavailable, trustedUserPool } from './sign-in.ts';
import {
  bytes,
  checkPoolToken,
  expiredTokenFor,
  idTokenFor,
  newKey,
  POOL,
  poolKey,
  poolKeys,
  tokenFor,
} from './testing/tokens.ts';

test("a valid access token gives the person's ID", async () => {
  expect(await checkPoolToken()(tokenFor('sam'))).toBe('sam');
});

const withAlexsId = () => {
  const [header, , signature] = tokenFor('sam').split('.');
  const [, claims] = tokenFor('alex').split('.');
  return [header, claims, signature].join('.');
};
const signedWithPublicKey = (content: string) =>
  createHmac('sha256', poolKey.publicKey.export({ format: 'pem', type: 'spki' }))
    .update(content)
    .digest('base64url');

const refused: [string, string][] = [
  ["another key that uses the real key's name", tokenFor('sam', { key: newKey().privateKey })],
  [
    "another key with the name of Moto's",
    tokenFor('sam', { key: newKey().privateKey, header: { kid: 'dummy' } }),
  ],
  ['an ID changed after signing', withAlexsId()],
  ['no signature', tokenFor('sam', { header: { alg: 'none' }, signature: () => '' })],
  [
    'alg none, with something as its signature',
    tokenFor('sam', { header: { alg: 'none' }, signature: () => 'AAAA' }),
  ],
  [
    'the public key used as a secret',
    tokenFor('sam', { header: { alg: 'HS256' }, signature: signedWithPublicKey }),
  ],
  ['expired', expiredTokenFor('sam')],
  ['an ID token', idTokenFor('sam')],
  ['another app', tokenFor('sam', { claims: { client_id: 'another' } })],
  ['an empty ID', tokenFor('')],
  ['no ID', tokenFor('sam', { claims: { sub: undefined } })],
  ['an empty string', ''],
  ['not a token', 'hello'],
];

test.each(refused)('refused: %s', async (_, token) => {
  const error: unknown = await checkPoolToken()(token).catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(Error);
  expect(error).not.toBeInstanceOf(KeysUnavailable);
});

test('an unknown key name is refused each time, and does not lock out a real one', async () => {
  const checkToken = checkPoolToken();
  const unknown = tokenFor('sam', { header: { kid: 'unknown' } });

  for (const token of [unknown, unknown]) {
    const error: unknown = await checkToken(token).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(KeysUnavailable);
  }
  expect(await checkToken(tokenFor('sam'))).toBe('sam');
});

test('a token from another user pool is refused without fetching anything', async () => {
  const fetch = vi.fn(poolKeys.fetch);
  const iss = 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_test';

  await expect(
    cognitoTokens(POOL, { fetch })(tokenFor('sam', { claims: { iss } })),
  ).rejects.not.toBeInstanceOf(KeysUnavailable);
  expect(fetch).not.toHaveBeenCalled();
});

test.each<[string, () => Promise<ArrayBuffer>]>([
  ['nothing answers', () => Promise.reject(new Error('No connection'))],
  ['a web page', () => Promise.resolve(bytes('<h1>Sign in to the Wi-Fi</h1>'))],
  ['JSON that is not an object', () => Promise.resolve(bytes('null'))],
  ['JSON without keys', () => Promise.resolve(bytes('{}'))],
  ['an empty list of keys', () => Promise.resolve(bytes('{"keys":[]}'))],
  ['a key that is not one', () => Promise.resolve(bytes('{"keys":[{}]}'))],
])("without the keys it can't check, then works once it has them: %s", async (_, answer) => {
  const fetch = vi.fn(poolKeys.fetch).mockImplementationOnce(answer);
  const checkToken = cognitoTokens(POOL, { fetch });

  await expect(checkToken(tokenFor('sam'))).rejects.toBeInstanceOf(KeysUnavailable);
  expect(await checkToken(tokenFor('sam'))).toBe('sam');
});

test('once the keys are known, valid tokens work without fetching them', async () => {
  const fetch = vi.fn(poolKeys.fetch);
  const checkToken = cognitoTokens(POOL, { fetch });
  await checkToken(tokenFor('sam'));
  fetch.mockRejectedValue(new Error('No connection'));

  // This one makes it look for new keys, which fails and mustn't lose the ones it has.
  await expect(checkToken(tokenFor('sam', { header: { kid: 'new' } }))).rejects.toThrow();
  expect(await checkToken(tokenFor('alex'))).toBe('alex');
});

const SETTINGS = { COGNITO_USER_POOL_ID: POOL.userPoolId, COGNITO_CLIENT_ID: POOL.clientId };

test('the user pool and app to trust come from the settings', () => {
  expect(trustedUserPool(SETTINGS)).toEqual(POOL);
});

test.each([
  ['COGNITO_USER_POOL_ID', undefined],
  ['COGNITO_USER_POOL_ID', ''],
  ['COGNITO_USER_POOL_ID', 'not-a-pool'],
  ['COGNITO_CLIENT_ID', undefined],
  ['COGNITO_CLIENT_ID', ''],
  ['COGNITO_CLIENT_ID', ' '],
])('it says which setting to fix: %s is %j', (name, value) => {
  const other = name === 'COGNITO_CLIENT_ID' ? 'COGNITO_USER_POOL_ID' : 'COGNITO_CLIENT_ID';
  const check = () => trustedUserPool({ ...SETTINGS, [name]: value });

  expect(check).toThrow(name);
  expect(check).not.toThrow(other);
});
