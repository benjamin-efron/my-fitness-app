/**
 * Who's asking. People sign in with Amazon Cognito, which gives them an access token, and the app
 * sends that with each request. This checks it.
 */
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { type Fetcher, SimpleFetcher } from 'aws-jwt-verify/https';
import { assertIsJwks, SimpleJwksCache } from 'aws-jwt-verify/jwk';
import { defineMiddleware } from 'hono/handler';

/**
 * Gives the ID of the person an access token belongs to. It throws KeysUnavailable if it can't
 * check, and anything else if the token isn't valid.
 */
export type CheckToken = (token: string) => Promise<string>;

/** What a route can read about its request: `c.get('userId')` is who's asking. */
export interface SignedIn {
  Variables: { userId: string };
}

/** The user pool's public keys couldn't be fetched, so no token can be checked. */
export class KeysUnavailable extends Error {}

/** Throws KeysUnavailable unless the address answers with at least one key. */
function onlyKeys(fetcher: Fetcher): Fetcher {
  return {
    fetch: async (address) => {
      try {
        const answer = await fetcher.fetch(address);
        const keys = JSON.parse(new TextDecoder().decode(answer)) as Parameters<
          typeof assertIsJwks
        >[0];
        assertIsJwks(keys);
        if (keys.keys.length > 0) return answer;
      } catch {
        // Whatever went wrong, the keys aren't there.
      }
      throw new KeysUnavailable();
    },
  };
}

/**
 * Accepts current access tokens from one user pool, for one app.
 *
 * The public keys come from Cognito. Only tests and `make local` pass another fetcher. Never let a
 * setting choose it, because whoever chooses the keys can sign in as anyone.
 */
export function cognitoTokens(
  { userPoolId, clientId }: { userPoolId: string; clientId: string },
  fetcher: Fetcher = new SimpleFetcher(),
): CheckToken {
  const verifier = CognitoJwtVerifier.create(
    { userPoolId, clientId, tokenUse: 'access' },
    { jwksCache: new SimpleJwksCache({ fetcher: onlyKeys(fetcher) }) },
  );
  return async (token) => {
    const { sub } = await verifier.verify(token);
    if (!sub) throw new Error('The token has no ID');
    return sub;
  };
}

/** The user pool and app to trust. There's no default, so it throws if a setting is wrong. */
export function trustedUserPool(settings: NodeJS.ProcessEnv) {
  const read = (name: string) => {
    const value = settings[name]?.trim();
    if (!value) throw new Error(`${name} is missing. ${HOW_TO_FIX}`);
    return value;
  };
  const userPoolId = read('COGNITO_USER_POOL_ID');
  const clientId = read('COGNITO_CLIENT_ID');
  try {
    CognitoJwtVerifier.parseUserPoolId(userPoolId);
  } catch {
    throw new Error(`COGNITO_USER_POOL_ID isn't the ID of a user pool. ${HOW_TO_FIX}`);
  }
  return { userPoolId, clientId };
}

const HOW_TO_FIX = 'Set it in backend/.env, or use `make local`, which needs no settings.';

/**
 * Refuses every request that has no valid token, whatever is wrong with it, unless its method and
 * path are in `open`.
 * Errors from checking a token are never printed or passed on, because they quote what was in it.
 */
export const requireSignIn = (checkToken: CheckToken, open: ReadonlySet<string>) =>
  defineMiddleware<SignedIn>(async (c, next) => {
    if (open.has(`${c.req.method} ${c.req.path}`)) return next();

    const [, token] = /^Bearer +(\S+)$/i.exec(c.req.header('Authorization') ?? '') ?? [];
    let userId: string | undefined;
    try {
      if (token) userId = await checkToken(token);
    } catch (error) {
      if (error instanceof KeysUnavailable) {
        console.error(
          "Couldn't fetch the user pool's keys. Check COGNITO_USER_POOL_ID and the connection.",
        );
        return c.json({ error: "Can't check who's signed in right now. Try again soon." }, 503);
      }
    }
    if (!userId) {
      return c.json({ error: 'Sign in first.' }, 401, { 'WWW-Authenticate': 'Bearer' });
    }
    c.set('userId', userId);
    return next();
  });
