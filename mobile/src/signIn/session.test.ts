import { createSession } from './session';
import type { SignInState } from './session';
import { readSettings } from './settings';
import type { UsableSettings } from './settings';
import { tokenStorage } from './tokenStorage';
import {
  failSecureStore,
  fixSecureStore,
  resetSecureStore,
  secureStoreContents,
  secureStoreUses,
} from '@/testing/secureStore';
import { ALEX, makeServers, PHONE_SETTINGS, refusal, SAM, STAND_IN_SETTINGS, step } from '@/testing/servers';
import type { Answer } from '@/testing/servers';

const standIn = readSettings(STAND_IN_SETTINGS, 'web') as UsableSettings;
const phone = readSettings(PHONE_SETTINGS, 'ios') as UsableSettings;
const NEW_PASSWORD = 'Alexs own password 3';

/** Answers when Cognito is broken that don't say why. */
const BROKEN: [string, Answer][] = [
  ['no message', { status: 500, body: { __type: 'InternalFailure' } }],
  ['a web page', { status: 503, body: '<html>Service Unavailable</html>' }],
];

let servers: ReturnType<typeof makeServers>;

/** The app after a restart: a new session, with whatever was saved. */
function start(settings = standIn) {
  const session = createSession({ settings, storage: tokenStorage, fetch: servers.fetch });
  /** Waits until this is true of the state. */
  const until = (isIt: (state: SignInState) => boolean) =>
    new Promise<SignInState>((resolve) => {
      const look = () => {
        if (isIt(session.getState())) {
          stop();
          resolve(session.getState());
        }
      };
      const stop = session.subscribe(look);
      look();
    });
  /** Waits until nothing is going on. */
  const settled = () =>
    until(
      (state) =>
        state.name === 'signed out' ||
        state.name === 'storage failed' ||
        (state.name === 'new password' && !state.saving) ||
        (state.name === 'signed in' && state.who !== 'asking' && !state.signingOut)
    );
  return { ...session, until, settled };
}

type App = ReturnType<typeof start>;

/** The app, open at Account. */
async function open(settings = standIn): Promise<App> {
  const app = start(settings);
  app.open();
  await app.settled();
  return app;
}

async function signIn(app: App, { email, password } = SAM): Promise<SignInState> {
  app.signIn(email, password);
  return app.settled();
}

const signedInAs = ({ id }: { id: string }) => ({ name: 'signed in', who: { id } });
const signedInBut = (problem: RegExp) => ({ name: 'signed in', who: { problem: expect.stringMatching(problem) } });
const signedOut = (problem?: RegExp) => ({
  name: 'signed out',
  problem: problem === undefined ? undefined : expect.stringMatching(problem),
});

beforeEach(() => {
  servers = makeServers();
  resetSecureStore();
});

describe('signing in', () => {
  it('signs in and shows the ID from the backend', async () => {
    const app = await open();

    expect(await signIn(app, { ...SAM, email: ` ${SAM.email} ` })).toMatchObject(signedInAs(SAM));

    const { AuthFlow, AuthParameters } = servers.requests[0].body;
    expect(AuthFlow).toBe('USER_PASSWORD_AUTH');
    // Spaces are part of a password.
    expect(AuthParameters).toEqual({ USERNAME: SAM.email, PASSWORD: SAM.password });
    expect(servers.asked()).toEqual(['InitiateAuth', 'me']);
  });

  it('starts with SRP, and never sends or saves the password', async () => {
    const app = await open(phone);

    // The made-up Cognito can't do the rest of SRP.
    expect(await signIn(app)).toMatchObject(signedOut(/No SRP here/));

    expect(servers.requests).toHaveLength(1);
    expect(servers.requests[0].url).toContain('https://cognito-idp.us-east-1.amazonaws.com');
    expect(servers.requests[0].body).toMatchObject({
      AuthFlow: 'USER_SRP_AUTH',
      AuthParameters: { USERNAME: SAM.email, SRP_A: expect.any(String) },
    });
    expect(JSON.stringify(servers.requests)).not.toContain(SAM.password.trim());
    expect(JSON.stringify(secureStoreContents())).not.toContain(SAM.password.trim());
  });

  it('sends nothing when there are no secure random numbers', async () => {
    const own = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    const getRandomValues = () => {
      throw new Error('no entropy');
    };
    Object.defineProperty(globalThis, 'crypto', { value: { getRandomValues }, configurable: true, writable: true });
    try {
      expect(await signIn(await open(phone))).toMatchObject(signedOut(/can't sign in securely on this phone/));
    } finally {
      delete (globalThis as { crypto?: unknown }).crypto;
      if (own) {
        Object.defineProperty(globalThis, 'crypto', own);
      }
    }
    expect(servers.requests).toEqual([]);
  });

  it("says it's signing in before the library starts", async () => {
    const app = await open();
    const uses = secureStoreUses().length;

    const done = app.signIn(SAM.email, SAM.password);

    expect(app.getState()).toMatchObject({ name: 'signing in' });
    await Promise.resolve();
    expect(secureStoreUses()).toHaveLength(uses);
    expect(servers.requests).toEqual([]);
    await done;
  });

  it('signs in once when asked twice at once', async () => {
    const app = await open();

    app.signIn(SAM.email, SAM.password);
    app.signIn(SAM.email, SAM.password);

    expect(await app.settled()).toMatchObject(signedInAs(SAM));
    expect(servers.asked()).toEqual(['InitiateAuth', 'me']);
  });

  it('says the email or password is wrong', async () => {
    const app = await open();
    const wrong = signedOut(/^The email or password is wrong/);

    expect(await signIn(app, { ...SAM, password: 'wrong' })).toMatchObject(wrong);
    expect(await signIn(app, { ...SAM, email: 'nobody@example.com' })).toMatchObject(wrong);
    servers.answerNext('InitiateAuth', refusal('UserNotFoundException', 'User does not exist.'));
    expect(await signIn(app)).toMatchObject({ ...wrong, email: SAM.email });
    expect(await signIn(app)).toMatchObject(signedInAs(SAM));
  });

  it('says what Cognito said when it refuses for another reason', async () => {
    servers.answer('InitiateAuth', refusal('NotAuthorizedException', 'User is disabled.'));

    expect(await signIn(await open())).toMatchObject(signedOut(/User is disabled\./));
  });

  it.each<[string, Answer, RegExp]>([
    ['there have been too many tries', refusal('LimitExceededException'), /Too many tries/],
    ['Cognito asks to slow down', refusal('TooManyRequestsException', '', 429), /Too many tries/],
    ["there's no connection", 'no answer', /no connection/],
    ["Cognito isn't working", refusal('InternalErrorException', '', 500), /Cognito isn't working/],
  ])('says when %s', async (_what, answer, problem) => {
    servers.answer('InitiateAuth', answer);

    expect(await signIn(await open())).toMatchObject(signedOut(problem));
  });

  it.each(BROKEN)("says that Cognito isn't working when it only answers with %s", async (_what, answer) => {
    servers.answer('InitiateAuth', answer);

    expect(await signIn(await open())).toMatchObject(signedOut(/Cognito isn't working/));
  });

  it("says that Cognito isn't working when only the status of its answer arrives", async () => {
    const lose = async () => {
      throw new TypeError('Network request failed');
    };
    servers.fetch = async () =>
      ({ ok: false, status: 500, headers: new Headers(), json: lose, text: lose }) as unknown as Response;

    expect(await signIn(await open())).toMatchObject(signedOut(/Cognito isn't working/));
  });

  it.each<[string, Answer]>([
    ['an emailed code', step('EMAIL_OTP')],
    ['a required reset', refusal('PasswordResetRequiredException')],
    ['a new password that needs more details', step('NEW_PASSWORD_REQUIRED', { requiredAttributes: '["name"]' })],
    ['a step nobody has heard of', step('SOMETHING_NEW')],
  ])("says when the account needs a step the app doesn't have: %s", async (_what, answer) => {
    servers.answerNext('InitiateAuth', answer);
    const app = await open();

    const state = await signIn(app);
    expect(state).toMatchObject(signedOut(/needs a step this app doesn't have/));
    expect(JSON.stringify(state)).not.toContain('new password');
    expect(secureStoreContents()).toEqual({});
    expect(await signIn(app)).toMatchObject(signedInAs(SAM));
  });

  it.each([
    ['the right password', SAM.password],
    ['a wrong password', 'wrong'],
  ])("says there's no connection when half the answer is lost: %s", async (_what, password) => {
    servers.answerNext('InitiateAuth', 'lost body');
    const app = await open();

    expect(await signIn(app, { ...SAM, password })).toMatchObject(signedOut(/no connection/));
    expect(await signIn(app)).toMatchObject(signedInAs(SAM));
  });

  // The library sends it again by itself. Cognito may refuse that only because it accepted the first one.
  describe('when an answer is lost and sending it again is refused', () => {
    it.each(['Incorrect username or password.', 'Invalid session for the user.'])(
      "says there was a connection problem, not that the password is wrong: %s",
      async (message) => {
        const app = await open();
        servers.answerNext('InitiateAuth', 'lost answer');
        servers.answerNext('InitiateAuth', refusal('NotAuthorizedException', message));

        const state = await signIn(app);

        expect(state).toMatchObject(signedOut(/^There was a connection problem.*Try again/));
        expect(JSON.stringify(state)).not.toMatch(/wrong|refused|Incorrect|Invalid session/);
        expect(await signIn(app, { ...SAM, password: 'wrong' })).toMatchObject(signedOut(/password is wrong/));
        expect(await signIn(app)).toMatchObject(signedInAs(SAM));
      }
    );

    it("says there's no connection when the reason for the refusal is lost too", async () => {
      servers.namesRefusalsInHeader = true;
      servers.answerNext('InitiateAuth', 'lost body');

      expect(await signIn(await open(), { ...SAM, password: 'wrong' })).toMatchObject(signedOut(/no connection/));
    });

    it('still says that the password is wrong when every answer arrived', async () => {
      servers.answerNext('InitiateAuth', { status: 503, body: '<html>Service Unavailable</html>' });

      expect(await signIn(await open(), { ...SAM, password: 'wrong' })).toMatchObject(signedOut(/password is wrong/));
      expect(servers.asked()).toEqual(['InitiateAuth', 'InitiateAuth']);
    });

    it('signs in when it is accepted instead', async () => {
      servers.answerNext('InitiateAuth', 'lost answer');

      expect(await signIn(await open())).toMatchObject(signedInAs(SAM));
    });
  });

  describe("when the sign-in can't be saved", () => {
    const SAVED = ['refreshToken', 'idToken', 'accessToken', 'clockDrift', 'clockDriftUnit', 'signInDetails'];

    it('knows everything that is saved', async () => {
      await signIn(await open());

      expect(Object.keys(secureStoreContents()).sort()).toEqual([...SAVED].sort());
    });

    it.each(SAVED)("removes everything and says so when the sign-in can't be saved: %s", async (name) => {
      const app = await open();
      failSecureStore((action, key) => action === 'save' && key === name);

      expect(await signIn(app)).toMatchObject(signedOut(/couldn't be saved/));
      expect(secureStoreContents()).toEqual({});
      expect(servers.asked()).not.toContain('me');

      fixSecureStore();
      expect(await signIn(app)).toMatchObject(signedInAs(SAM));
    });

    // Then what was saved can't be removed either.
    it.each(SAVED)('has nobody signed in after a restart when storage stops working at %s', async (name) => {
      const app = await open();
      let broken = false;
      failSecureStore((action, key) => (broken ||= action === 'save' && key === name));

      expect(await signIn(app)).toMatchObject(signedOut(/couldn't be saved/));

      fixSecureStore();
      expect((await open()).getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
    });

    it('can try again straight away when storage stopped working halfway', async () => {
      const app = await open();
      let broken = false;
      failSecureStore((action, key) => (broken ||= action === 'save' && key === 'clockDrift'));
      await signIn(app);
      fixSecureStore();

      expect(await signIn(app, SAM)).toMatchObject(signedInAs(SAM));
    });
  });
});

describe('choosing a new password', () => {
  /** Signed out, not knowing whether Alex's new password was set, with what else went wrong. */
  const inDoubt = (problem?: RegExp) => ({
    ...signedOut(problem),
    email: ALEX.email,
    advice: expect.stringMatching(/may already work. Sign in with the new password first/),
  });

  async function askedForOne(): Promise<App> {
    const app = await open();
    expect(await signIn(app, ALEX)).toEqual({ name: 'new password', saving: false });
    return app;
  }

  it('asks for a new password, and signs in with it', async () => {
    const app = await askedForOne();

    app.choosePassword(NEW_PASSWORD);
    expect(await app.settled()).toMatchObject(signedInAs(ALEX));

    // It's still signed in after a restart, and the new password works from then on.
    const restarted = await open();
    expect(restarted.getState()).toMatchObject(signedInAs(ALEX));
    await restarted.signOut();
    expect(await signIn(restarted, { ...ALEX, password: NEW_PASSWORD })).toMatchObject(signedInAs(ALEX));
  });

  it('says why a new password was refused, and accepts another', async () => {
    const app = await askedForOne();

    app.choosePassword('short');
    expect(await app.settled()).toMatchObject({
      name: 'new password',
      problem: expect.stringContaining('Password not long enough'),
    });

    app.choosePassword(NEW_PASSWORD);
    expect(await app.settled()).toMatchObject(signedInAs(ALEX));
  });

  it.each(['InvalidParameterException', 'PasswordHistoryPolicyViolationException'])(
    "keeps the form when Cognito can't take the password: %s",
    async (type) => {
      const app = await askedForOne();
      servers.answerNext('RespondToAuthChallenge', refusal(type, 'Not that one'));

      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toMatchObject({
        name: 'new password',
        problem: expect.stringContaining('Not that one'),
      });

      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toMatchObject(signedInAs(ALEX));
    }
  );

  it('goes back to signing in when it took too long, without saying that nothing was set', async () => {
    const app = await askedForOne();
    servers.answerNext(
      'RespondToAuthChallenge',
      refusal('NotAuthorizedException', 'Invalid session for the user, session is expired.')
    );

    app.choosePassword(NEW_PASSWORD);

    expect(await app.settled()).toEqual(inDoubt());
    expect(await signIn(app, ALEX)).toMatchObject({ name: 'new password' });
  });

  it.each<[string, Answer]>([
    ['one nobody has heard of', step('SOMETHING_NEW')],
    ['an emailed code', step('EMAIL_OTP')],
  ])("says which password to use when there's another step after it: %s", async (_what, answer) => {
    const app = await askedForOne();
    servers.answerNext('RespondToAuthChallenge', answer);

    app.choosePassword(NEW_PASSWORD);

    expect(await app.settled()).toEqual({
      ...signedOut(/needs a step this app doesn't have.*new password works from now on/),
      email: ALEX.email,
      advice: undefined,
    });
  });

  it('starts over when the screen is opened again', async () => {
    const app = await askedForOne();

    app.open();
    expect(await app.settled()).toMatchObject({ ...signedOut(), email: ALEX.email });

    expect((await open()).getState()).toMatchObject(signedOut());
    expect(secureStoreContents()).toEqual({});
    expect(await signIn(app, ALEX)).toMatchObject({ name: 'new password' });
  });

  it('never saves either password', async () => {
    const saved: string[] = [];
    const watching = {
      ...tokenStorage,
      setItem: async (key: string, value: string) => {
        saved.push(value);
        await tokenStorage.setItem(key, value);
      },
    };
    const session = createSession({ settings: standIn, storage: watching, fetch: servers.fetch });
    await session.open();
    await session.signIn(ALEX.email, ALEX.password);
    await session.choosePassword(NEW_PASSWORD);

    expect(session.getState()).toMatchObject({ name: 'signed in' });
    expect(saved).not.toEqual([]);
    expect(saved.join()).not.toContain(ALEX.password);
    expect(saved.join()).not.toContain(NEW_PASSWORD);
  });

  it('sets the new password once when asked twice at once', async () => {
    const app = await askedForOne();

    app.choosePassword(NEW_PASSWORD);
    app.choosePassword(NEW_PASSWORD);

    expect(await app.settled()).toMatchObject(signedInAs(ALEX));
    expect(servers.asked().filter((what) => what === 'RespondToAuthChallenge')).toHaveLength(1);
  });

  describe("and the app can't tell whether it was set", () => {
    const ALEXS_OWN = { ...ALEX, password: NEW_PASSWORD };

    /** Alex chose a password, but the answers were lost. */
    async function leftInDoubt(): Promise<App> {
      const app = await askedForOne();
      servers.answerNext('RespondToAuthChallenge', 'lost answer');
      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toEqual(inDoubt());
      return app;
    }

    // The library sends it again by itself, and Cognito refuses that because the first one worked.
    it('says to try the new password first when one answer was lost', async () => {
      const app = await leftInDoubt();

      expect(servers.asked().filter((what) => what === 'RespondToAuthChallenge')).toHaveLength(2);
      expect(await signIn(app, ALEXS_OWN)).toMatchObject(signedInAs(ALEX));
    });

    it('also says why when every answer was lost', async () => {
      const app = await askedForOne();
      servers.answer('RespondToAuthChallenge', 'lost answer');

      app.choosePassword(NEW_PASSWORD);

      expect(await app.settled()).toEqual(inDoubt(/no connection/));
      expect(await signIn(app, ALEXS_OWN)).toMatchObject(signedInAs(ALEX));
    });

    it("also says why when Cognito isn't working", async () => {
      const app = await askedForOne();
      servers.answer('RespondToAuthChallenge', refusal('InternalErrorException', '', 500));

      app.choosePassword(NEW_PASSWORD);

      expect(await app.settled()).toEqual(inDoubt(/Cognito isn't working/));
    });

    it.each(BROKEN)("also says why when Cognito isn't working and only answers with %s", async (_what, answer) => {
      const app = await askedForOne();
      servers.answer('RespondToAuthChallenge', answer);

      app.choosePassword(NEW_PASSWORD);

      expect(await app.settled()).toEqual(inDoubt(/Cognito isn't working/));
    });

    it('still says so when signing in with the new one is refused after a lost answer', async () => {
      const app = await leftInDoubt();
      servers.answerNext('InitiateAuth', 'lost answer');
      servers.answerNext('InitiateAuth', refusal('NotAuthorizedException', 'Incorrect username or password.'));

      expect(await signIn(app, ALEXS_OWN)).toEqual(inDoubt(/connection problem/));
    });

    it('also says why when half an answer was lost', async () => {
      const app = await askedForOne();
      servers.answerNext('RespondToAuthChallenge', 'lost body');

      app.choosePassword(NEW_PASSWORD);

      expect(await app.settled()).toEqual(inDoubt(/no connection/));
      expect(await signIn(app, ALEXS_OWN)).toMatchObject(signedInAs(ALEX));
    });

    it('also says why when there were too many tries', async () => {
      const app = await askedForOne();
      servers.answer('RespondToAuthChallenge', refusal('TooManyRequestsException', '', 429));

      app.choosePassword(NEW_PASSWORD);

      expect(await app.settled()).toEqual(inDoubt(/Too many tries/));
    });

    it('can still use the temporary password when nothing was sent', async () => {
      const app = await askedForOne();
      servers.connected = false;
      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toEqual(inDoubt(/no connection/));

      servers.connected = true;
      expect(await signIn(app, ALEXS_OWN)).toEqual(inDoubt(/wrong/));
      expect(await signIn(app, ALEX)).toEqual({ name: 'new password', saving: false });
      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toMatchObject(signedInAs(ALEX));
    });

    it("doesn't keep the form when the reason for a refusal was lost", async () => {
      const app = await askedForOne();
      servers.namesRefusalsInHeader = true;
      servers.answerNext('RespondToAuthChallenge', 'lost body');

      app.choosePassword('short');

      expect(await app.settled()).toEqual(inDoubt(/no connection/));
      expect(await signIn(app, ALEX)).toMatchObject({ name: 'new password' });
    });

    it('still says so after opening the screen again, even if storage failed meanwhile', async () => {
      const app = await leftInDoubt();

      app.open();
      expect(await app.settled()).toEqual(inDoubt());

      failSecureStore((action) => action === 'read');
      app.open();
      expect(await app.settled()).toMatchObject({ name: 'storage failed' });
      fixSecureStore();
      app.open();
      expect(await app.settled()).toEqual(inDoubt());
    });

    it('says so after leaving while the password was being saved', async () => {
      const app = await askedForOne();
      const release = servers.hold('RespondToAuthChallenge');
      servers.answerNext('RespondToAuthChallenge', 'lost answer');
      app.choosePassword(NEW_PASSWORD);

      app.open();
      expect(app.getState()).toEqual({ name: 'new password', saving: true });
      release();
      await app.settled();
      app.open();

      expect(await app.settled()).toEqual(inDoubt());
    });

    it('still says so after tries that fail, however the email is typed', async () => {
      const app = await leftInDoubt();

      expect(await signIn(app, { ...ALEX, password: 'wrong' })).toEqual(inDoubt(/wrong/));
      servers.connected = false;
      expect(await signIn(app, ALEXS_OWN)).toEqual(inDoubt(/no connection/));
      servers.connected = true;
      expect(await signIn(app, { ...ALEX, email: 'Alex@Example.com', password: 'wrong' })).toEqual({
        ...inDoubt(/wrong/),
        email: 'Alex@Example.com',
      });
    });

    it('only says so for that email', async () => {
      const app = await leftInDoubt();

      expect(await signIn(app, { ...SAM, password: 'wrong' })).toEqual({
        ...signedOut(/wrong/),
        email: SAM.email,
        advice: undefined,
      });
      expect(await signIn(app)).toMatchObject(signedInAs(SAM));
      await app.signOut();
      expect(app.getState()).toEqual({ ...signedOut(), email: '', advice: undefined });

      expect(await signIn(app, { ...ALEX, password: 'wrong' })).toEqual(inDoubt(/wrong/));
    });

    it('says so for each of two people', async () => {
      const app = await leftInDoubt();
      servers.answerNext('InitiateAuth', step('NEW_PASSWORD_REQUIRED', { USER_ID_FOR_SRP: SAM.email }));
      expect(await signIn(app)).toMatchObject({ name: 'new password' });
      servers.answerNext('RespondToAuthChallenge', refusal('NotAuthorizedException'));
      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toEqual({ ...inDoubt(), email: SAM.email });

      expect(await signIn(app, { ...ALEX, password: 'wrong' })).toEqual(inDoubt(/wrong/));
    });

    describe('stops saying so once Cognito accepts a password', () => {
      const NO_ADVICE = { name: 'signed out', advice: undefined };

      it('and signs in', async () => {
        const app = await leftInDoubt();
        await signIn(app, ALEXS_OWN);
        await app.signOut();

        expect(await signIn(app, { ...ALEX, password: 'wrong' })).toMatchObject({ ...NO_ADVICE, email: ALEX.email });
      });

      it('and it was the temporary one', async () => {
        const app = await askedForOne();
        servers.connected = false;
        app.choosePassword(NEW_PASSWORD);
        await app.settled();
        servers.connected = true;
        expect(await signIn(app, ALEX)).toMatchObject({ name: 'new password' });

        app.open();

        expect(await app.settled()).toEqual({ ...signedOut(), email: ALEX.email, advice: undefined });
      });

      it("and the sign-in can't be saved", async () => {
        const app = await leftInDoubt();
        failSecureStore((action) => action === 'save');

        expect(await signIn(app, ALEXS_OWN)).toMatchObject({ ...signedOut(/couldn't be saved/), ...NO_ADVICE });
      });

      it.each(['EMAIL_OTP', 'SOMETHING_NEW'])('and asks for a step: %s', async (name) => {
        const app = await leftInDoubt();
        servers.answerNext('InitiateAuth', step(name));

        expect(await signIn(app, ALEXS_OWN)).toMatchObject({ ...signedOut(/needs a step/), ...NO_ADVICE });
      });
    });

    it("still says so when what's left couldn't be removed, so nothing was sent", async () => {
      const app = await leftInDoubt();
      const asked = servers.asked().length;
      failSecureStore((action) => action === 'remove');

      expect(await signIn(app, ALEXS_OWN)).toEqual(inDoubt(/couldn't be saved/));
      expect(servers.asked()).toHaveLength(asked);
    });
  });

  it.each(['refreshToken', 'accessToken', 'signInDetails'])(
    "removes everything and says so when the sign-in can't be saved after choosing a password: %s",
    async (name) => {
      const app = await askedForOne();
      failSecureStore((action, key) => action === 'save' && key === name);

      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toMatchObject(signedOut(/new password.*couldn't be saved/));
      expect(secureStoreContents()).toEqual({});

      fixSecureStore();
      expect(await signIn(app, { ...ALEX, password: NEW_PASSWORD })).toMatchObject(signedInAs(ALEX));
    }
  );
});

describe('staying signed in', () => {
  /** Signs in, and leaves tokens that last this long. */
  async function signedIn(seconds = 3600): Promise<App> {
    servers.secondsTokensLast = seconds;
    const app = await open();
    expect(await signIn(app)).toMatchObject(signedInAs(SAM));
    servers.requests.length = 0;
    return app;
  }

  it('is still signed in after a restart, without the password', async () => {
    await signedIn();

    expect((await open()).getState()).toMatchObject(signedInAs(SAM));
    expect(servers.asked()).toEqual(['me']);
  });

  it("asks nobody anything until it's opened", async () => {
    await signedIn();
    const uses = secureStoreUses().length;

    const app = start();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(app.getState()).toEqual({ name: 'checking' });
    expect(servers.requests).toEqual([]);
    expect(secureStoreUses()).toHaveLength(uses);
  });

  it('renews with the replaced refresh token the second time', async () => {
    await signedIn(0);
    const first = secureStoreContents().refreshToken;

    expect((await open()).getState()).toMatchObject(signedInAs(SAM));
    const second = secureStoreContents().refreshToken;
    expect((await open()).getState()).toMatchObject(signedInAs(SAM));

    const renewals = servers.requests.filter(({ what }) => what === 'GetTokensFromRefreshToken');
    expect(renewals.map(({ body }) => body.RefreshToken)).toEqual([first, second]);
    expect(second).not.toBe(first);
  });

  it("stays signed in when it can't renew because there's no connection", async () => {
    await signedIn(0);
    servers.connected = false;

    const app = await open();
    expect(app.getState()).toMatchObject(signedInBut(/no connection/));

    servers.connected = true;
    app.askAgain();
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
  });

  it("stays signed in when it can't renew because Cognito isn't working", async () => {
    await signedIn(0);
    servers.answer('GetTokensFromRefreshToken', refusal('InternalErrorException', '', 500));

    const app = await open();
    expect(app.getState()).toMatchObject(signedInBut(/Cognito isn't working/));

    servers.answer('GetTokensFromRefreshToken', undefined);
    app.askAgain();
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
  });

  it("stays signed in when it can't renew because Cognito isn't working and doesn't say why", async () => {
    await signedIn(0);
    servers.answer('GetTokensFromRefreshToken', { status: 500, body: { __type: 'InternalFailure' } });

    expect((await open()).getState()).toMatchObject(signedInBut(/Cognito isn't working/));
  });

  it.each(['NotAuthorizedException', 'RefreshTokenReuseException'])(
    'says it was signed out when Cognito refuses to renew: %s',
    async (type) => {
      await signedIn(0);
      servers.answer('GetTokensFromRefreshToken', refusal(type));

      const app = await open();
      expect(app.getState()).toMatchObject(signedOut(/You were signed out/));
      expect(secureStoreContents()).toEqual({});
      expect(servers.asked()).not.toContain('me');

      servers.secondsTokensLast = 3600;
      expect(await signIn(app)).toMatchObject(signedInAs(SAM));
    }
  );

  it.each([['accessToken'], ['signInDetails'], ['refreshToken']])(
    "says it can't read, not that nobody is signed in, when storage can't be read: %s",
    async (name) => {
      await signedIn();
      failSecureStore((action, key) => action === 'read' && key === name);

      const app = await open();
      expect(app.getState()).toEqual({ name: 'storage failed', action: 'read' });

      fixSecureStore();
      app.open();
      expect(await app.settled()).toMatchObject(signedInAs(SAM));
    }
  );

  // The refresh token that was used can't be used again, so losing the new one would sign them out.
  it("stays signed in when the renewed sign-in can't be saved, and saves it later", async () => {
    await signedIn(0);
    // As when the phone is locked while it's renewing.
    failSecureStore((action) => action === 'save');

    const app = await open();
    expect(app.getState()).toMatchObject(signedInBut(/couldn't be saved/));

    fixSecureStore();
    app.askAgain();
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
    expect(servers.canRenew(secureStoreContents().refreshToken)).toBe(true);
    expect((await open()).getState()).toMatchObject(signedInAs(SAM));
  });

  it('stays signed in when the phone is locked while it renews', async () => {
    await signedIn(0);
    const release = servers.hold('GetTokensFromRefreshToken');
    const app = start();
    app.open();
    while (!servers.asked().includes('GetTokensFromRefreshToken')) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    // A locked phone can't read either, and the library reads before it saves.
    failSecureStore(() => true);
    release();
    expect(await app.settled()).toEqual({ name: 'storage failed', action: 'read' });

    fixSecureStore();
    app.open();
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
    expect(servers.canRenew(secureStoreContents().refreshToken)).toBe(true);
    expect((await open()).getState()).toMatchObject(signedInAs(SAM));
  });

  describe('and opening the screen again while it renews', () => {
    /** Opens the screen, leaves while it's renewing, and opens it again. */
    async function reopened(): Promise<{ app: App; release: () => void }> {
      await signedIn(0);
      const release = servers.hold('GetTokensFromRefreshToken');
      const app = start();
      app.open();
      while (!servers.asked().includes('GetTokensFromRefreshToken')) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      app.open();
      // Long enough for the second to want a renewal too.
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { app, release };
    }

    // A refresh token works once, so using it twice would sign them out.
    it('renews once', async () => {
      const { app, release } = await reopened();

      release();

      expect(await app.settled()).toMatchObject(signedInAs(SAM));
      expect(servers.asked().filter((what) => what === 'GetTokensFromRefreshToken')).toHaveLength(1);
    });

    it('says it was signed out when Cognito refuses', async () => {
      const { app, release } = await reopened();
      servers.cancel(SAM.email);

      release();

      expect(await app.settled()).toMatchObject(signedOut(/You were signed out/));
      expect(secureStoreContents()).toEqual({});
    });
  });

  it('renews once and asks again when the backend refuses', async () => {
    await signedIn();
    servers.answerNext('me', { status: 401, body: {} });

    expect((await open()).getState()).toMatchObject(signedInAs(SAM));
    expect(servers.asked()).toEqual(['me', 'GetTokensFromRefreshToken', 'me']);
  });

  it('stays signed in when it still refuses', async () => {
    await signedIn();
    servers.answer('me', { status: 401, body: {} });

    expect((await open()).getState()).toMatchObject(signedInBut(/doesn't accept/));
    expect(servers.asked()).toEqual(['me', 'GetTokensFromRefreshToken', 'me']);
    expect(secureStoreContents().accessToken).toBeDefined();
  });

  it("says it was signed out when the backend refuses and Cognito won't renew", async () => {
    await signedIn();
    servers.answer('me', { status: 401, body: {} });
    servers.cancel(SAM.email);

    expect((await open()).getState()).toMatchObject(signedOut(/You were signed out/));
    expect(secureStoreContents()).toEqual({});
  });

  it.each<[string, () => void, RegExp]>([
    ["isn't running", () => servers.answer('me', 'no answer'), /backend isn't running/],
    ["isn't working", () => servers.answer('me', { status: 503, body: {} }), /backend isn't working/],
    ["can't be reached", () => (servers.connected = false), /no connection/],
  ])('stays signed in and can ask again when the backend %s', async (_what, breakIt, problem) => {
    await signedIn();
    breakIt();
    const app = await open();
    expect(app.getState()).toMatchObject(signedInBut(problem));

    servers.answer('me', undefined);
    servers.connected = true;
    app.askAgain();
    expect(app.getState()).toMatchObject({ name: 'signed in', who: 'asking' });
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
  });

  describe('and signing out', () => {
    it('signs out with no connection, leaving nothing in storage', async () => {
      const app = await signedIn();
      servers.connected = false;

      await app.signOut();

      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
      expect((await open()).getState()).toMatchObject(signedOut());
    });

    it('is signed out before Cognito has answered', async () => {
      const app = await signedIn();
      const refreshToken = secureStoreContents().refreshToken;
      const release = servers.hold('RevokeToken');

      await app.signOut();
      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});

      release();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(servers.requests.at(-1)).toMatchObject({ what: 'RevokeToken', body: { Token: refreshToken } });
      // Asks Cognito to cancel the sign-in, so a copy of it can't be renewed.
      expect(servers.canRenew(refreshToken)).toBe(false);
    });

    it.each<[string, Answer | undefined]>([
      ['answers', undefined],
      ['fails', 'no answer'],
    ])("someone else can sign in while Cognito hasn't answered the sign-out, before it %s", async (_what, answer) => {
      const app = await signedIn();
      servers.answer('RevokeToken', answer);
      const release = servers.hold('RevokeToken');
      await app.signOut();

      await signIn(app, ALEX);
      app.choosePassword(NEW_PASSWORD);
      expect(await app.settled()).toMatchObject(signedInAs(ALEX));

      release();
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(app.getState()).toMatchObject(signedInAs(ALEX));
      expect((await open()).getState()).toMatchObject(signedInAs(ALEX));
    });

    it('stays signed out when a renewal finishes after signing out', async () => {
      await signedIn(0);
      const release = servers.hold('GetTokensFromRefreshToken');
      const app = start();
      app.open();
      while (!servers.asked().includes('GetTokensFromRefreshToken')) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      await app.signOut();
      expect(app.getState()).toMatchObject(signedOut());
      release();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
      expect(servers.asked()).not.toContain('me');
    });

    // The one that's saved was already used, so cancelling that wouldn't be enough.
    it("cancels the renewed sign-in when it couldn't be saved", async () => {
      await signedIn(0);
      failSecureStore((action) => action === 'save');
      const app = await open();
      expect(app.getState()).toMatchObject(signedInBut(/couldn't be saved/));
      const used = secureStoreContents().refreshToken;

      await app.signOut();
      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
      await new Promise((resolve) => setTimeout(resolve, 20));

      const cancelled = servers.requests.at(-1)!;
      expect(cancelled.what).toBe('RevokeToken');
      expect(cancelled.body.Token).toMatch(/^refresh-/);
      expect(cancelled.body.Token).not.toBe(used);
    });

    it('signs out once when asked twice at once', async () => {
      const app = await signedIn();

      await Promise.all([app.signOut(), app.signOut()]);

      expect(app.getState()).toMatchObject(signedOut());
      expect(servers.asked()).toEqual(['RevokeToken']);
    });

    const REMOVED = ['idToken', 'accessToken', 'refreshToken', 'clockDrift', 'clockDriftUnit', 'signInDetails'];

    it.each(REMOVED)("stays signed in and says so when it can't be removed: %s", async (name) => {
      const app = await signedIn();
      const refreshToken = secureStoreContents().refreshToken;
      failSecureStore((action, key) => action === 'remove' && key === name);

      await app.signOut();
      expect(app.getState()).toMatchObject({ ...signedInAs(SAM), problem: expect.stringMatching(/still signed in/) });

      // They still are after leaving, and after a restart.
      app.open();
      expect(await app.settled()).toMatchObject(signedInAs(SAM));
      expect((await open()).getState()).toMatchObject(signedInAs(SAM));

      // It leaves nothing behind when signing out works the second time, and Cognito is still asked to cancel it.
      fixSecureStore();
      await app.signOut();
      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(servers.canRenew(refreshToken)).toBe(false);
    });

    // Then what was removed can't be put back either.
    it.each(REMOVED)('never says nobody is signed in while something is left: %s', async (name) => {
      const app = await signedIn();
      let broken = false;
      failSecureStore((action, key) => {
        broken ||= action === 'remove' && key === name;
        return broken && action !== 'read';
      });

      await app.signOut();
      expect(app.getState()).toMatchObject({ name: 'signed in', problem: expect.stringMatching(/still signed in/) });

      // After a restart, only what storage has counts.
      const restarted = await open();
      if (name === 'idToken' || name === 'accessToken') {
        expect(restarted.getState()).toMatchObject(signedInAs(SAM));
      } else {
        expect(restarted.getState()).toEqual({ name: 'storage failed', action: 'remove' });
      }

      fixSecureStore();
      await app.signOut();
      expect(app.getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
    });

    it('finishes removing a sign-in that was half removed before a restart', async () => {
      const app = await signedIn();
      let broken = false;
      failSecureStore((action, key) => {
        broken ||= action === 'remove' && key === 'refreshToken';
        return broken && action !== 'read';
      });
      await app.signOut();
      fixSecureStore();

      expect((await open()).getState()).toMatchObject(signedOut());
      expect(secureStoreContents()).toEqual({});
    });

    it('still finds out who it is when signing out failed meanwhile', async () => {
      await signedIn();
      const app = start();
      const release = servers.hold('me');
      app.open();
      await app.until((state) => state.name === 'signed in');
      failSecureStore((action) => action === 'remove');

      await app.signOut();
      release();

      expect(await app.settled()).toMatchObject({ ...signedInAs(SAM), problem: expect.any(String) });
    });

    it('ignores an answer about someone who signed out', async () => {
      await signedIn();
      const app = start();
      const release = servers.hold('me');
      app.open();
      while (!servers.asked().includes('me')) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      await app.signOut();
      const seen: SignInState[] = [];
      app.subscribe(() => seen.push(app.getState()));

      await signIn(app, ALEX);
      app.choosePassword(NEW_PASSWORD);
      release();
      expect(await app.settled()).toMatchObject(signedInAs(ALEX));
      await new Promise((resolve) => setTimeout(resolve, 20));

      expect(app.getState()).toMatchObject(signedInAs(ALEX));
      expect(JSON.stringify(seen)).not.toContain(SAM.id);
      expect(JSON.stringify(seen)).not.toContain(SAM.email);
    });
  });
});

describe('opening the screen again', () => {
  it("doesn't stop signing in", async () => {
    const app = await open();
    app.signIn(SAM.email, SAM.password);

    app.open();

    expect(app.getState()).toMatchObject({ name: 'signing in' });
    expect(await app.settled()).toMatchObject(signedInAs(SAM));
  });

  it('still says what went wrong meanwhile, with the email', async () => {
    const app = await open();
    await signIn(app, { ...SAM, password: 'wrong' });

    app.open();

    expect(await app.settled()).toMatchObject({ ...signedOut(/wrong/), email: SAM.email });
  });
});
