import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import AccountScreen from './index';
import { press, pressWithoutWaiting } from '@/testing/press';
import { failSecureStore, fixSecureStore, resetSecureStore, secureStoreContents } from '@/testing/secureStore';
import { ALEX, makeServers, SAM, STAND_IN_SETTINGS } from '@/testing/servers';

jest.mock('expo-router', () => jest.requireActual('@/testing/mockRouter'));

const NEW_PASSWORD = 'Alexs own password 3';
const environment = { ...process.env };
const realFetch = globalThis.fetch;

let servers: ReturnType<typeof makeServers>;

beforeEach(() => {
  resetSecureStore();
  servers = makeServers();
  globalThis.fetch = servers.fetch as typeof fetch;
  // Only a browser can use a stand-in, and nobody can finish signing in with SRP in a test.
  jest.replaceProperty(Platform, 'OS', 'web');
  Object.assign(process.env, STAND_IN_SETTINGS);
});

afterEach(() => {
  jest.restoreAllMocks();
  globalThis.fetch = realFetch;
  process.env = { ...environment };
});

const button = (name: string) => screen.getByRole('button', { name });
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

/** Opens the screen, and waits for the form. */
async function openForm() {
  await render(<AccountScreen />);
  await screen.findByLabelText('Email');
}

async function signIn({ email, password } = SAM) {
  await type('Email', email);
  await type('Password', password);
  await press('Sign in');
}

async function openNewPassword() {
  await openForm();
  await signIn(ALEX);
  await screen.findByLabelText('New password');
}

describe('AccountScreen', () => {
  it('signs in and shows the ID', async () => {
    await openForm();
    expect(screen.getByText('Account')).toBeOnTheScreen();

    await signIn();

    expect(await screen.findByText(SAM.id)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(button('Sign out')).toBeEnabled();
  });

  it("can't sign in until both fields have something", async () => {
    await openForm();
    await type('Email', ' ');
    await type('Password', SAM.password);
    expect(button('Sign in')).toBeDisabled();

    await type('Email', SAM.email);
    await type('Password', '');
    expect(button('Sign in')).toBeDisabled();

    await type('Password', SAM.password);
    expect(button('Sign in')).toBeEnabled();
  });

  it('keeps the email after a wrong password', async () => {
    await openForm();

    await signIn({ ...SAM, password: 'wrong' });

    expect(await screen.findByText('The email or password is wrong.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email')).toHaveProp('value', SAM.email);
    await type('Password', SAM.password);
    await press('Sign in');
    expect(await screen.findByText(SAM.id)).toBeOnTheScreen();
  });

  it('signs in once on a double tap', async () => {
    await openForm();
    await type('Email', SAM.email);
    await type('Password', SAM.password);

    await pressWithoutWaiting(button('Sign in'), 2);

    expect(await screen.findByText(SAM.id)).toBeOnTheScreen();
    expect(servers.asked()).toEqual(['InitiateAuth', 'me']);
  });

  it('asks for the new password twice, and says when they differ', async () => {
    await openNewPassword();
    const asked = servers.asked().length;

    await type('New password', NEW_PASSWORD);
    expect(button('Save')).toBeDisabled();
    await type('New password again', `${NEW_PASSWORD} `);
    await press('Save');

    expect(screen.getByText("These passwords aren't the same.")).toBeOnTheScreen();
    expect(servers.asked()).toHaveLength(asked);

    await type('New password again', NEW_PASSWORD);
    expect(screen.queryByText("These passwords aren't the same.")).toBeNull();
    await press('Save');
    expect(await screen.findByText(ALEX.id)).toBeOnTheScreen();
  });

  it('says why a new password was refused, and keeps the form', async () => {
    await openNewPassword();
    await type('New password', 'short');
    await type('New password again', 'short');

    await press('Save');

    expect(await screen.findByText('Password not long enough')).toBeOnTheScreen();
    expect(button('Save')).toBeEnabled();
  });

  describe("when the app can't tell whether a new password was set", () => {
    const ADVICE = /may already work. Sign in with the new password first/;

    async function saveWithLostAnswer() {
      await openNewPassword();
      servers.answerNext('RespondToAuthChallenge', 'lost answer');
      await type('New password', NEW_PASSWORD);
      await type('New password again', NEW_PASSWORD);
      await press('Save');
      expect(await screen.findByText(ADVICE)).toBeOnTheScreen();
    }

    it('says which to try first, and still has the email', async () => {
      await saveWithLostAnswer();

      expect(screen.getByLabelText('Email')).toHaveProp('value', ALEX.email);
      expect(screen.getByLabelText('Password')).toHaveProp('value', '');
      await type('Password', NEW_PASSWORD);
      await press('Sign in');
      expect(await screen.findByText(ALEX.id)).toBeOnTheScreen();
    });

    it('still says so beside what went wrong next, and after coming back', async () => {
      await saveWithLostAnswer();

      await type('Password', ALEX.password);
      await press('Sign in');
      expect(await screen.findByText('The email or password is wrong.')).toBeOnTheScreen();
      expect(screen.getByText(ADVICE)).toBeOnTheScreen();

      await screen.unmount();
      await render(<AccountScreen />);
      expect(await screen.findByText(ADVICE)).toBeOnTheScreen();
      expect(screen.getByText('The email or password is wrong.')).toBeOnTheScreen();
    });
  });

  it("shows what's happening after leaving while signing in and coming back", async () => {
    const answer = servers.hold('InitiateAuth');
    await openForm();
    await type('Email', SAM.email);
    await type('Password', SAM.password);
    await pressWithoutWaiting(button('Sign in'));
    expect(screen.getByText('Signing in…')).toBeOnTheScreen();
    expect(button('Sign in')).toBeDisabled();

    await screen.unmount();
    await render(<AccountScreen />);
    expect(screen.getByText('Signing in…')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email')).toHaveProp('value', SAM.email);

    await screen.unmount();
    await waitFor(() => expect(servers.asked()).toContain('InitiateAuth'));
    answer();
    await waitFor(() => expect(servers.asked()).toContain('me'));
    await render(<AccountScreen />);
    expect(await screen.findByText(SAM.id)).toBeOnTheScreen();
  });

  it('signs out', async () => {
    await openForm();
    await signIn();
    await screen.findByText(SAM.id);

    await press('Sign out');

    expect(await screen.findByLabelText('Email')).toHaveProp('value', '');
    expect(screen.queryByText(SAM.id)).toBeNull();
    expect(secureStoreContents()).toEqual({});
  });

  it("says when signing out didn't work", async () => {
    await openForm();
    await signIn();
    await screen.findByText(SAM.id);
    failSecureStore((action) => action === 'remove');

    await press('Sign out');

    expect(await screen.findByText(/you're still signed in/)).toBeOnTheScreen();
    expect(screen.getByText(SAM.id)).toBeOnTheScreen();
    fixSecureStore();
    await press('Sign out');
    expect(await screen.findByLabelText('Email')).toBeOnTheScreen();
  });

  it('says what went wrong with the backend, and asks again', async () => {
    servers.answer('me', 'no answer');
    await openForm();
    await signIn();

    expect(await screen.findByText(/The backend isn't running/)).toBeOnTheScreen();
    expect(screen.getByText("You're signed in.")).toBeOnTheScreen();
    expect(screen.queryByText(SAM.id)).toBeNull();
    expect(button('Sign out')).toBeEnabled();

    servers.answer('me', undefined);
    await press('Try again');
    expect(await screen.findByText(SAM.id)).toBeOnTheScreen();
    expect(screen.queryByText(/The backend isn't running/)).toBeNull();
  });

  // Trying again takes away what's above Sign out, so it moves up under the finger.
  describe('a second tap right after Try again', () => {
    /** Taps Sign out, which does nothing, and then again once it no longer counts as the same tap. */
    async function expectSignOutOnlyLater() {
      await press('Sign out');
      expect(screen.getByText("You're signed in.")).toBeOnTheScreen();
      expect(secureStoreContents().refreshToken).toBeDefined();

      const later = Date.now() + 1000;
      jest.spyOn(Date, 'now').mockImplementation(() => later);
      await press('Sign out');
      expect(await screen.findByLabelText('Email')).toBeOnTheScreen();
    }

    it("doesn't sign out while the backend is asked again", async () => {
      servers.answer('me', { status: 503, body: {} });
      await openForm();
      await signIn();
      await screen.findByText(/The backend isn't working/);
      const answer = servers.hold('me');

      await pressWithoutWaiting(button('Try again'));

      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      await expectSignOutOnlyLater();
      answer();
    });

    it("doesn't sign out once secure storage can be read", async () => {
      await openForm();
      await signIn();
      await screen.findByText(SAM.id);
      await screen.unmount();
      failSecureStore((action) => action === 'read');
      await render(<AccountScreen />);
      await screen.findByText(/secure storage couldn't be read/);
      fixSecureStore();

      await press('Try again');

      await screen.findByText("You're signed in.");
      await expectSignOutOnlyLater();
    });
  });

  it("says when secure storage can't be read, and tries again", async () => {
    failSecureStore((action) => action === 'read');
    await render(<AccountScreen />);

    expect(await screen.findByText(/secure storage couldn't be read/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email')).toBeNull();

    fixSecureStore();
    await press('Try again');
    expect(await screen.findByLabelText('Email')).toBeOnTheScreen();
  });

  it('says which setting is wrong', async () => {
    process.env.EXPO_PUBLIC_COGNITO_ENDPOINT = 'http://127.0.0.1:3002';
    jest.replaceProperty(Platform, 'OS', 'ios');

    await render(<AccountScreen />);
    await act(async () => {});

    expect(screen.getByText(/EXPO_PUBLIC_COGNITO_ENDPOINT/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(servers.requests).toEqual([]);
  });

  it("says that signing in isn't set up", async () => {
    delete process.env.EXPO_PUBLIC_API_URL;

    await render(<AccountScreen />);

    expect(screen.getByText(/isn't set up in this build/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email')).toBeNull();
  });
});
