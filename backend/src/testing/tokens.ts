/**
 * A made-up user pool, with its own signing key and tokens, so tests need neither the network nor
 * AWS. The key is made as the tests run, and is different each time.
 */
import { generateKeyPairSync, type KeyObject, sign } from 'node:crypto';
import { type Fetcher } from 'aws-jwt-verify/https';
import { cognitoTokens } from '../sign-in.ts';

export const POOL = { userPoolId: 'us-east-1_example', clientId: 'example' };
export const ISSUER = `https://cognito-idp.us-east-1.amazonaws.com/${POOL.userPoolId}`;

export const newKey = () => generateKeyPairSync('rsa', { modulusLength: 2048 });

const KEY_NAME = 'the-real-key';
/** The pool's own key. */
export const poolKey = newKey();

const encode = (part: unknown) => Buffer.from(JSON.stringify(part)).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);

interface Changes {
  claims?: Record<string, unknown>;
  header?: Record<string, unknown>;
  key?: KeyObject;
  /** Makes the signature, for a token that isn't signed the usual way. */
  signature?: (content: string) => string;
}

/** An access token like Cognito's for this person, with anything about it changed. */
export function tokenFor(id: string, { claims, header, key, signature }: Changes = {}) {
  const content = [
    encode({ alg: 'RS256', kid: KEY_NAME, ...header }),
    encode({
      sub: id,
      iss: ISSUER,
      client_id: POOL.clientId,
      token_use: 'access',
      iat: now(),
      exp: now() + 3600,
      ...claims,
    }),
  ].join('.');
  const signed =
    signature?.(content) ??
    sign('sha256', Buffer.from(content), key ?? poolKey.privateKey).toString('base64url');
  return `${content}.${signed}`;
}

export const expiredTokenFor = (id: string) => tokenFor(id, { claims: { exp: now() - 60 } });

/** The ID token that comes with an access token. It names the app in `aud` instead. */
export const idTokenFor = (id: string) =>
  tokenFor(id, { claims: { token_use: 'id', aud: POOL.clientId, client_id: undefined } });

/** What an address answers with, as the library wants it. */
export const bytes = (text: string) => new TextEncoder().encode(text).buffer;

/** Gives the pool's public keys, and nothing for any other address. */
export const poolKeys: Fetcher = {
  fetch: (address) =>
    address === `${ISSUER}/.well-known/jwks.json`
      ? Promise.resolve(
          bytes(
            JSON.stringify({
              keys: [
                {
                  ...poolKey.publicKey.export({ format: 'jwk' }),
                  kid: KEY_NAME,
                  alg: 'RS256',
                  use: 'sig',
                },
              ],
            }),
          ),
        )
      : Promise.reject(new Error(`A test asked for ${address}`)),
};

/** Checks tokens from the made-up pool. */
export const checkPoolToken = () => cognitoTokens(POOL, poolKeys);
