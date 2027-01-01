import { noticeLostAnswers } from './lostAnswers';

type Reply = { status: number; body: string } | 'no answer' | 'lost body';

const ACCEPTED = { status: 200, body: '{"Session":"a session"}' };
const REFUSED = { status: 400, body: '{"__type":"NotAuthorizedException"}' };

let replies: Reply[];
let cognito: ReturnType<typeof noticeLostAnswers>;

/** A made-up `fetch`, which gives the replies in order. A lost body is a 500's, since the library sends those again. */
async function giveNext(): Promise<Response> {
  const reply = replies.shift()!;
  if (reply === 'no answer') {
    throw new TypeError('Network request failed');
  }
  const text = async () => {
    if (reply === 'lost body') {
      throw new TypeError('The connection was lost');
    }
    return reply.body;
  };
  const status = reply === 'lost body' ? 500 : reply.status;
  return {
    ok: status === 200,
    status,
    headers: new Headers({ 'x-amzn-errortype': 'Made up' }),
    text,
    json: async () => JSON.parse(await text()),
  } as Response;
}

/** Sends a request as the library does, which carries on without a body it can't read. */
async function send(operation: string, reply: Reply): Promise<void> {
  replies.push(reply);
  try {
    const response = await cognito.fetch('https://cognito.example.com', {
      headers: { 'X-Amz-Target': `AWSCognitoIdentityProviderService.${operation}` },
    });
    await response.json();
  } catch {
    // The library sends it again, or gives up.
  }
}

beforeEach(() => {
  replies = [];
  cognito = noticeLostAnswers(giveNext);
});

describe('noticeLostAnswers', () => {
  it('forgets an answer lost in the first step once the second is sent', async () => {
    await send('InitiateAuth', 'no answer');
    expect(cognito.lostAnswer()).toBe(true);
    await send('InitiateAuth', ACCEPTED);
    expect(cognito.lostAnswer()).toBe(true);

    await send('RespondToAuthChallenge', REFUSED);

    expect(cognito.lostAnswer()).toBe(false);
  });

  it('notices an answer lost in the second step, after it is sent again and answered', async () => {
    await send('InitiateAuth', ACCEPTED);
    await send('RespondToAuthChallenge', 'no answer');
    await send('RespondToAuthChallenge', REFUSED);

    expect(cognito.lostAnswer()).toBe(true);
  });

  // The library can still be cancelling or renewing an old sign-in meanwhile.
  it.each(['RevokeToken', 'GetTokensFromRefreshToken'])('takes no notice of %s', async (other) => {
    await send('InitiateAuth', ACCEPTED);
    await send(other, 'no answer');
    await send(other, 'lost body');
    expect(cognito.lostAnswer()).toBe(false);

    await send('InitiateAuth', 'no answer');
    await send(other, ACCEPTED);
    await send('InitiateAuth', REFUSED);
    expect(cognito.lostAnswer()).toBe(true);
  });

  it("counts a body that can't be read, but not one that isn't JSON", async () => {
    await send('InitiateAuth', { status: 503, body: '<html>Service Unavailable</html>' });
    expect(cognito.lostAnswer()).toBe(false);

    await send('InitiateAuth', 'lost body');
    expect(cognito.lostAnswer()).toBe(true);
  });

  it('forgets a lost answer when starting over, even if the next one starts with the same step', async () => {
    await send('InitiateAuth', 'no answer');

    cognito.startOver();
    expect(cognito.lostAnswer()).toBe(false);
    await send('InitiateAuth', REFUSED);

    expect(cognito.lostAnswer()).toBe(false);
  });

  it('passes on what arrives, and errors unchanged', async () => {
    const init = { headers: { 'X-Amz-Target': 'AWSCognitoIdentityProviderService.InitiateAuth' } };
    replies = [ACCEPTED, REFUSED];

    const accepted = await cognito.fetch('https://cognito.example.com', init);
    expect(accepted).toMatchObject({ ok: true, status: 200 });
    expect(accepted.headers.get('x-amzn-errortype')).toBe('Made up');
    expect(await accepted.json()).toEqual({ Session: 'a session' });
    expect(await cognito.fetch('https://cognito.example.com', init)).toMatchObject({ ok: false, status: 400 });

    const error = new TypeError('Network request failed');
    const failing = noticeLostAnswers(() => Promise.reject(error));
    await expect(failing.fetch('https://cognito.example.com', init)).rejects.toBe(error);
  });
});
