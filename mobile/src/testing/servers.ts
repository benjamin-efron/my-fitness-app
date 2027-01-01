import type { Values } from '@/signIn';

/**
 * A made-up Cognito and backend for tests, as a `fetch` that records every
 * request. People, tokens and passwords are made up as the test runs. Tokens
 * only need to be readable, since the app doesn't check who signed them.
 */

/** Settings for a browser with a stand-in, where the password can be sent, so tests can get past signing in. */
export const STAND_IN_SETTINGS: Values = {
  EXPO_PUBLIC_API_URL: 'http://127.0.0.1:3000',
  EXPO_PUBLIC_COGNITO_USER_POOL_ID: 'us-east-1_example',
  EXPO_PUBLIC_COGNITO_CLIENT_ID: 'example',
  EXPO_PUBLIC_COGNITO_ENDPOINT: 'http://127.0.0.1:3002',
};

/** Settings like the ones on a phone, where signing in uses SRP. */
export const PHONE_SETTINGS: Values = {
  ...STAND_IN_SETTINGS,
  EXPO_PUBLIC_API_URL: 'https://api.example.com',
  EXPO_PUBLIC_COGNITO_ENDPOINT: undefined,
};

export const SAM = { email: 'sam@example.com', password: ' Sams password 1', id: 'sams-id' };
export const ALEX = { email: 'alex@example.com', password: 'Temporary password 2', id: 'alexs-id' };

type Json = Record<string, unknown>;

export type SentRequest = {
  /** What was asked: an operation of Cognito's such as `InitiateAuth`, or `me` or `keys`. */
  what: string;
  url: string;
  body: Json;
  headers: Headers;
};

type Whole = { status: number; body: unknown };

/**
 * An answer to give: a status and a body, or nothing, as with no connection.
 * The other two do what was asked first, and then lose all of the usual answer,
 * or only its body.
 */
export type Answer = Whole | 'no answer' | 'lost answer' | 'lost body';

/** One of Cognito's refusals. */
export const refusal = (type: string, message = 'Made up', status = 400): Whole => ({
  status,
  body: { __type: type, message },
});

/** One of Cognito's extra steps. */
export const step = (name: string, parameters: Json = {}): Whole => ({
  status: 200,
  body: { ChallengeName: name, ChallengeParameters: parameters, Session: 'a session' },
});

const encode = (value: Json) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function makeServers() {
  const people = [
    { ...SAM, temporary: false },
    { ...ALEX, temporary: true },
  ];
  const requests: SentRequest[] = [];
  /** Who each token belongs to. */
  const accessTokens = new Map<string, string>();
  const refreshTokens = new Map<string, string>();
  const always = new Map<string, Answer>();
  const next = new Map<string, Answer[]>();
  const held = new Map<string, Promise<void>>();
  let made = 0;

  const servers = {
    requests,
    /** How long new tokens last. With 0 they have to be renewed every time. */
    secondsTokensLast: 3600,
    connected: true,
    /** Whether a refusal's name is in a header too, which arrives even if the body is lost. */
    namesRefusalsInHeader: false,

    /** What was asked, in order. */
    asked: () => requests.map(({ what }) => what),
    /** Answers this way every time, until it's `undefined`. */
    answer(what: string, answer: Answer | undefined) {
      if (answer) {
        always.set(what, answer);
      } else {
        always.delete(what);
      }
    },
    /** Answers this way once, after any others that are waiting. */
    answerNext(what: string, answer: Answer) {
      next.set(what, [...(next.get(what) ?? []), answer]);
    },
    /** Doesn't answer until the function it returns is called. What it does is decided then. */
    hold(what: string): () => void {
      let release = () => {};
      held.set(what, new Promise((resolve) => (release = resolve)));
      return () => {
        held.delete(what);
        release();
      };
    },
    /** Ends someone's sign-in, so it can't be renewed. */
    cancel(email: string) {
      for (const [token, owner] of refreshTokens) {
        if (owner === email) {
          refreshTokens.delete(token);
        }
      }
    },
    canRenew: (refreshToken: string) => refreshTokens.has(refreshToken),
    fetch,
  };

  function tokensFor(email: string): Whole {
    made += 1;
    const { id } = people.find((person) => person.email === email)!;
    const now = Math.floor(Date.now() / 1000);
    const token = (use: string) =>
      [
        encode({ alg: 'none' }),
        encode({
          token_use: use,
          sub: `not-${id}`,
          jti: `${use}-${made}`,
          origin_jti: 'made-up',
          username: email,
          'cognito:username': email,
          iat: now,
          exp: now + servers.secondsTokensLast,
        }),
        'made-up',
      ].join('.');
    const AccessToken = token('access');
    const RefreshToken = `refresh-${made}`;
    accessTokens.set(AccessToken, email);
    refreshTokens.set(RefreshToken, email);
    return {
      status: 200,
      body: { AuthenticationResult: { AccessToken, IdToken: token('id'), RefreshToken, TokenType: 'Bearer' } },
    };
  }

  const wrongPassword = () => refusal('NotAuthorizedException', 'Incorrect username or password.');

  const cognito: Record<string, (body: Json) => Whole> = {
    InitiateAuth(body) {
      const { USERNAME, PASSWORD, SRP_A } = body.AuthParameters as Record<string, string>;
      const person = people.find(({ email }) => email === USERNAME);
      if (SRP_A) {
        // Jest can't load the library's maths for the next step, so nobody gets further with SRP here.
        return refusal('NotAuthorizedException', 'No SRP here.');
      }
      if (person?.password !== PASSWORD) {
        return wrongPassword();
      }
      return person.temporary
        ? step('NEW_PASSWORD_REQUIRED', { USER_ID_FOR_SRP: USERNAME, requiredAttributes: '[]', userAttributes: '{}' })
        : tokensFor(person.email);
    },
    RespondToAuthChallenge(body) {
      const { USERNAME, NEW_PASSWORD } = body.ChallengeResponses as Record<string, string>;
      const person = people.find(({ email }) => email === USERNAME)!;
      if (body.ChallengeName === 'NEW_PASSWORD_REQUIRED') {
        if (!person.temporary) {
          return refusal('NotAuthorizedException', 'Invalid session for the user, session can only be used once.');
        }
        if (NEW_PASSWORD.length < 8) {
          return refusal('InvalidPasswordException', 'Password not long enough');
        }
        Object.assign(person, { password: NEW_PASSWORD, temporary: false });
      }
      return tokensFor(person.email);
    },
    GetTokensFromRefreshToken(body) {
      const email = refreshTokens.get(body.RefreshToken as string);
      if (!email) {
        return refusal('NotAuthorizedException', 'Refresh Token has been revoked');
      }
      // Each can be used once, as with the real user pool.
      refreshTokens.delete(body.RefreshToken as string);
      return tokensFor(email);
    },
    RevokeToken(body) {
      refreshTokens.delete(body.Token as string);
      return { status: 200, body: {} };
    },
  };

  function usualAnswer({ what, headers, body }: SentRequest): Whole {
    if (what === 'keys') {
      return { status: 200, body: { keys: [] } };
    }
    if (what === 'me') {
      const email = accessTokens.get(headers.get('Authorization')?.replace('Bearer ', '') ?? '');
      const person = people.find((one) => one.email === email);
      return person ? { status: 200, body: { id: person.id } } : { status: 401, body: { error: 'Sign in' } };
    }
    return cognito[what](body);
  }

  async function fetch(url: string, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    const operation = headers.get('X-Amz-Target')?.split('.')[1];
    const [address] = url.split('?');
    const what = operation ?? (address.endsWith('/.well-known/jwks.json') ? 'keys' : address.endsWith('/me') ? 'me' : url);
    const request = { what, url, headers, body: init.body ? JSON.parse(init.body as string) : {} };
    requests.push(request);
    await held.get(what);
    const answer = servers.connected ? (next.get(what)?.shift() ?? always.get(what) ?? usualAnswer(request)) : 'no answer';
    if (answer === 'no answer') {
      throw new TypeError('Network request failed');
    }
    const { status, body } = typeof answer === 'string' ? usualAnswer(request) : answer;
    if (answer === 'lost answer') {
      throw new TypeError('Network request failed');
    }
    const text = async () => {
      if (answer === 'lost body') {
        throw new TypeError('Network request failed');
      }
      return typeof body === 'string' ? body : JSON.stringify(body);
    };
    const type = (body as Json | null)?.__type;
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers(servers.namesRefusalsInHeader && type ? { 'x-amzn-errortype': String(type) } : {}),
      json: async () => JSON.parse(await text()),
      text,
    } as Response;
  }

  return servers;
}
