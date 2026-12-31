import { CognitoAuth } from 'amazon-cognito-identity-js';
import type { SignInOutput } from 'amazon-cognito-identity-js';

import { askWho } from './backend';
import type { Fetch } from './backend';
import { keepSignIn } from './keptSignIn';
import { noticeLostAnswers } from './lostAnswers';
import {
  BACKEND_PROBLEMS,
  ENDED,
  explain,
  explainDoubt,
  namesStep,
  NEEDS_STEP,
  NEW_PASSWORD_IN_DOUBT,
  NEW_PASSWORD_NEEDS_STEP,
  NEW_PASSWORD_NOT_SAVED,
  NOT_REMOVED,
  NOT_SAVED,
  REFUSED_AFTER_LOST_ANSWER,
  refusedPassword,
  refusedSignIn,
} from './problems';
import { prepareSecureRandom } from './secureRandom';
import type { UsableSettings } from './settings';
import { StorageFailed } from './storage';
import type { TokenStorage } from './storage';

export type SignInState =
  | { name: 'checking' }
  /** The sign-in can't be read, or what's left of one can't be removed. */
  | { name: 'storage failed'; action: StorageFailed['action'] }
  /** `email` is the last one entered, so it needn't be entered again. `advice` says which password to try for it. */
  | { name: 'signed out'; email: string; problem?: string; advice?: string }
  | { name: 'signing in'; email: string }
  | { name: 'new password'; saving: boolean; problem?: string }
  /** `who` comes from the backend. `problem` is about signing out. */
  | { name: 'signed in'; who: 'asking' | { id: string } | { problem: string }; signingOut: boolean; problem?: string };

export type Session = ReturnType<typeof createSession>;

/** Cognito said that the sign-in is no longer valid. */
class Ended extends Error {}

/** Waits until the screen shows the latest state. SRP's maths stops JavaScript for seconds, so nothing changes during it. */
const drawn = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * Everything about signing in, as one state and what can be done to it. The app
 * only makes one (see `useSignIn.ts`): with refresh tokens that work once, two
 * could sign the user out. Making one asks nobody anything until it's opened.
 *
 * Each action checks the state first and changes it straight away, so asking
 * twice does it once. None of them throw: what went wrong is in the state.
 */
export function createSession({
  settings,
  storage,
  fetch,
}: {
  settings: UsableSettings;
  storage: TokenStorage;
  fetch: Fetch;
}) {
  const kept = keepSignIn(storage, settings.clientId);
  const cognito = noticeLostAnswers(fetch);
  const auth = new CognitoAuth(
    {
      userPoolId: settings.userPoolId,
      clientId: settings.clientId,
      fetch: cognito.fetch,
      ...(settings.standIn && { endpoint: settings.cognitoUrl }),
    },
    // As the second argument it gets short names. As `tokenStorage` they'd contain an email, which secure storage refuses.
    kept.storage,
    false
  );

  let state: SignInState = { name: 'checking' };
  let opening = false;
  let email = '';
  // Emails whose new password may or may not have been set. Only in memory, and in lower case, since capitals don't matter in one.
  const inDoubt = new Set<string>();
  // Goes up whenever an answer that's still coming no longer counts.
  let latest = 0;
  // The access token that's being got, if any. Signing out forgets it, since it's no use to whoever comes next.
  let gettingToken: Promise<string> | undefined;
  const listeners = new Set<() => void>();

  function set(next: SignInState): void {
    state = next;
    listeners.forEach((listener) => listener());
  }

  /** Every way to end up signed out, so that none forgets the advice. */
  function setSignedOut(problem?: string): void {
    const advice = inDoubt.has(email.toLowerCase()) ? NEW_PASSWORD_IN_DOUBT : undefined;
    set({ name: 'signed out', email, problem, advice });
  }

  /** Cognito accepted a password for this email, so it's clear which one works. */
  function noLongerInDoubt(): void {
    inDoubt.delete(email.toLowerCase());
  }

  /** Ends up signed out, with nothing left of a sign-in if that's possible. If not, it's removed before the next one. */
  async function giveUp(problem?: string): Promise<void> {
    await kept.clear().catch(() => {});
    setSignedOut(problem);
  }

  /** Checks who's signed in, when the screen opens. It also starts over if a new password was never chosen. */
  async function open(): Promise<void> {
    const busy =
      state.name === 'signing in' ||
      (state.name === 'new password' && state.saving) ||
      (state.name === 'signed in' && state.signingOut);
    if (busy || opening) {
      return;
    }
    opening = true;
    latest += 1;
    const problem = state.name === 'signed out' ? state.problem : undefined;
    set({ name: 'checking' });
    try {
      // While a token is being got, only that can tell: the library may be removing a sign-in that Cognito ended.
      if (gettingToken || (await kept.isComplete())) {
        ask();
        return;
      }
      // Something is only left if saving or removing a sign-in failed partway.
      if ((await kept.copy()).length > 0) {
        await kept.clear();
      }
      setSignedOut(problem);
    } catch (error) {
      set({ name: 'storage failed', action: error instanceof StorageFailed ? error.action : 'read' });
    } finally {
      opening = false;
    }
  }

  /**
   * An access token that works, renewed if it has run out, or if `forceRefresh`.
   * Asking while one is being got gives the same answer. If Cognito refuses, the
   * library is still removing the tokens for the first to ask when it answers the
   * second, who would find some left and take the sign-in as still valid.
   */
  function accessToken(forceRefresh: boolean): Promise<string> {
    if (gettingToken) {
      return gettingToken;
    }
    const getting = getToken(forceRefresh).finally(() => {
      if (gettingToken === getting) {
        gettingToken = undefined;
      }
    });
    gettingToken = getting;
    return getting;
  }

  async function getToken(forceRefresh: boolean): Promise<string> {
    let problem: unknown = new Error('No tokens');
    try {
      const { tokens } = await auth.fetchAuthSession({ forceRefresh });
      if (tokens) {
        return tokens.accessToken.toString();
      }
    } catch (error) {
      problem = error;
    }
    // The library removes the tokens if Cognito ended the sign-in, whichever way it said so.
    if (!(await kept.isComplete())) {
      throw new Ended();
    }
    throw problem;
  }

  /** Asks the backend who's signed in, and shows what it says unless that no longer counts. */
  async function ask(problem?: string): Promise<void> {
    latest += 1;
    const asked = latest;
    const show = (who: { id: string } | { problem: string }) => {
      if (asked === latest) {
        set({ name: 'signed in', who, signingOut: false, problem });
      }
    };

    set({ name: 'signed in', who: 'asking', signingOut: false, problem });
    try {
      let answer = await askWho(settings, fetch, await accessToken(false));
      if (answer === 'refused' && asked === latest) {
        // A new token fixes it if the phone's clock was wrong.
        answer = await askWho(settings, fetch, await accessToken(true));
      }
      show(typeof answer === 'string' ? { problem: BACKEND_PROBLEMS[answer] } : answer);
    } catch (error) {
      if (asked !== latest) {
        return;
      }
      if (error instanceof Ended) {
        await giveUp(ENDED);
      } else if (error instanceof StorageFailed && error.action === 'read') {
        set({ name: 'storage failed', action: 'read' });
      } else {
        show({ problem: explain(error) });
      }
    }
  }

  /** Goes where Cognito says, after a password it accepted. `needsStep` is what to say if that's a step the app doesn't have. */
  async function next({ isSignedIn, nextStep }: SignInOutput, needsStep: string): Promise<void> {
    noLongerInDoubt();
    if (isSignedIn) {
      email = '';
      await ask();
    } else if (
      nextStep.signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED' &&
      !nextStep.missingAttributes?.length
    ) {
      set({ name: 'new password', saving: false });
    } else {
      await giveUp(needsStep);
    }
  }

  async function signIn(typedEmail: string, password: string): Promise<void> {
    if (state.name !== 'signed out') {
      return;
    }
    email = typedEmail.trim();
    set({ name: 'signing in', email });
    await drawn();
    let output: SignInOutput;
    let cleared = false;
    try {
      prepareSecureRandom();
      // Nobody is signed in, so anything left is from a sign-in that failed, and the library would trip over it.
      await kept.clear();
      cleared = true;
      cognito.startOver();
      output = await auth.signIn({
        username: email,
        password,
        // This sends the password, so it's only for a stand-in, which can't do SRP. Settings refuse those on a phone.
        options: settings.standIn ? { authFlowType: 'USER_PASSWORD_AUTH' } : undefined,
      });
    } catch (error) {
      // The library only saves something, or gets a step, once Cognito has accepted the password.
      if ((cleared && error instanceof StorageFailed) || namesStep(error)) {
        noLongerInDoubt();
      }
      if (error instanceof StorageFailed) {
        await giveUp(NOT_SAVED);
      } else {
        await giveUp(cognito.lostAnswer() && refusedSignIn(error) ? REFUSED_AFTER_LOST_ANSWER : explain(error));
      }
      return;
    }
    await next(output, NEEDS_STEP);
  }

  async function choosePassword(password: string): Promise<void> {
    if (state.name !== 'new password' || state.saving) {
      return;
    }
    set({ name: 'new password', saving: true });
    let output: SignInOutput;
    try {
      output = await auth.confirmSignIn({ challengeResponse: password });
    } catch (error) {
      if (error instanceof StorageFailed) {
        await giveUp(NEW_PASSWORD_NOT_SAVED);
      } else if (refusedPassword(error)) {
        set({ name: 'new password', saving: false, problem: explain(error) });
      } else if (namesStep(error)) {
        await giveUp(NEW_PASSWORD_NEEDS_STEP);
      } else {
        // The library sends it again by itself and only reports the last failure, so an earlier one may have worked.
        inDoubt.add(email.toLowerCase());
        await giveUp(explainDoubt(error));
      }
      return;
    }
    await next(output, NEW_PASSWORD_NEEDS_STEP);
  }

  /** Removes the tokens. The library then asks Cognito to cancel the sign-in, which can take 30 seconds, so this doesn't wait. */
  function removeTokens(): Promise<void> {
    return new Promise((resolve, reject) => {
      const stop = auth.listen(({ event }) => {
        if (event === 'signedOut') {
          stop();
          resolve();
        }
      });
      auth.signOut().then(resolve, (error) => {
        stop();
        reject(error);
      });
    });
  }

  async function signOut(): Promise<void> {
    if (state.name !== 'signed in' || state.signingOut) {
      return;
    }
    const { who } = state;
    latest += 1;
    gettingToken = undefined;
    set({ ...state, signingOut: true, problem: undefined });
    let copy: [string, string][] = [];
    try {
      copy = await kept.copy();
      await removeTokens();
    } catch {
      // Half a sign-in couldn't be cancelled in Cognito when they try again, so put back what was removed.
      await kept.putBack(copy);
      if (who === 'asking') {
        ask(NOT_REMOVED);
      } else {
        set({ name: 'signed in', who, signingOut: false, problem: NOT_REMOVED });
      }
      return;
    }
    await giveUp();
  }

  return {
    getState: () => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open,
    signIn,
    choosePassword,
    signOut,
    /** Asks the backend again, after it didn't say who it is. */
    async askAgain(): Promise<void> {
      if (state.name === 'signed in' && !state.signingOut && state.who !== 'asking') {
        await ask();
      }
    },
  };
}
