import { Hono } from 'hono';
import { z } from 'zod';
import { letLocalPagesIn } from './pages.ts';

const COGNITO = 'AWSCognitoIdentityProviderService.';

const refreshRequest = z.object({ ClientId: z.string().min(1), RefreshToken: z.string().min(1) });
const refreshAnswer = z.object({
  AuthenticationResult: z.looseObject({ AccessToken: z.string().min(1) }),
});

/** Gives undefined if it isn't JSON, because the error would quote the text, which can hold tokens. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Passes requests for Cognito on to Moto, for two reasons:
 *
 * - Moto answers a browser's preflight request with an error, so a web page can't use it directly.
 * - Moto 5.2.6 can't do `GetTokensFromRefreshToken`, which is how the app refreshes its tokens. So
 *   this asks Moto for the older `REFRESH_TOKEN_AUTH` instead, and gives the answer the newer shape.
 *
 * The real user pool replaces the refresh token each time. This gives back the one that was sent,
 * which keeps working, so it can't show whether the app saves a new one.
 */
export function createProxy(moto: string) {
  const proxy = new Hono();
  proxy.post('/', async (c) => {
    const target = c.req.header('X-Amz-Target') ?? '';
    if (!target.startsWith(COGNITO)) {
      return c.json({ message: 'This only passes on requests for Cognito.' }, 400);
    }
    const ask = (action: string, body: string) =>
      fetch(moto, {
        method: 'POST',
        headers: {
          'X-Amz-Target': action,
          'Content-Type': c.req.header('Content-Type') ?? 'application/x-amz-json-1.1',
        },
        body,
      });
    const body = await c.req.text();
    if (target !== `${COGNITO}GetTokensFromRefreshToken`) {
      const answer = await ask(target, body);
      return giveBack(answer, answer.body);
    }

    const request = refreshRequest.safeParse(parseJson(body));
    if (!request.success) {
      const message = 'Refreshing needs a ClientId and a RefreshToken.';
      return c.json({ __type: 'InvalidParameterException', message }, 400);
    }
    const { ClientId, RefreshToken } = request.data;
    const answer = await ask(
      `${COGNITO}InitiateAuth`,
      JSON.stringify({
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        ClientId,
        AuthParameters: { REFRESH_TOKEN: RefreshToken },
      }),
    );
    // Before reading it, because Moto's own errors are web pages rather than JSON.
    if (!answer.ok) return giveBack(answer, answer.body);
    const { AuthenticationResult } = refreshAnswer.parse(parseJson(await answer.text()));
    return giveBack(
      answer,
      JSON.stringify({ AuthenticationResult: { ...AuthenticationResult, RefreshToken } }),
    );
  });
  return letLocalPagesIn(proxy);
}

/** Without Moto's other headers. It has its own for letting pages in, and two would clash. */
function giveBack(answer: Response, body: BodyInit | null) {
  return new Response(body, {
    status: answer.status,
    headers: { 'Content-Type': answer.headers.get('Content-Type') ?? 'application/json' },
  });
}
