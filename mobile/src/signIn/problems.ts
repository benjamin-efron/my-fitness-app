import { StorageFailed } from './storage';

/** What the user reads when something fails. */

export const NEEDS_STEP = "Your account needs a step this app doesn't have, so you can't sign in here.";
export const NEW_PASSWORD_NEEDS_STEP = `${NEEDS_STEP} Your new password works from now on, so use that one, not the temporary one.`;
export const NEW_PASSWORD_IN_DOUBT =
  "The app couldn't tell whether your new password was set, so it may already work. Sign in with the new password first, and with the temporary one only if that's refused.";
export const NOT_SAVED = "Your sign-in couldn't be saved in this phone's secure storage, so you're not signed in. Try again.";
export const NEW_PASSWORD_NOT_SAVED =
  "Your new password works from now on, but your sign-in couldn't be saved in this phone's secure storage. Sign in again with the new password.";
export const NOT_RENEWED = "Your sign-in was renewed, but couldn't be saved in this phone's secure storage. Try again.";
export const ENDED = 'You were signed out, because Cognito no longer accepts this sign-in. Sign in again.';
export const NOT_REMOVED = "Your sign-in couldn't be removed from this phone, so you're still signed in. Try again.";

export const NO_CONNECTION = "There's no connection. Try again once you're online.";
export const REFUSED_AFTER_LOST_ANSWER = 'There was a connection problem while signing in. Try again.';
export const BACKEND_PROBLEMS = {
  refused: "The backend doesn't accept this sign-in. Try signing out and in again.",
  'not working': "The backend isn't working right now. Try again later.",
  'not running': "The backend isn't running, so it can't say who you are. Try again later.",
  'no connection': NO_CONNECTION,
};

const TOO_MANY = ['TooManyRequestsException', 'LimitExceededException', 'TooManyFailedAttemptsException'];

type Problem = { name?: string; message?: string; statusCode?: number };

/** Refusals of a new password itself, so another one can be tried. */
const REFUSED_PASSWORD = ['InvalidPasswordException', 'PasswordHistoryPolicyViolationException', 'InvalidParameterException'];

/** Whether only part of Cognito's answer arrived. The library doesn't say so, and carries on as if the rest was empty. */
function wasCutOff(error: unknown): boolean {
  const { name, message = '' } = error as Problem;
  return message === 'Unknown error' || (name === 'SignInException' && message.endsWith('undefined'));
}

/** Whether Cognito asked for a step that the library doesn't have. It only does that after accepting a password. */
export function namesStep(error: unknown): boolean {
  const { name, message = '' } = error as Problem;
  // The library also throws this when it has forgotten the sign-in.
  return name === 'SignInException' && !wasCutOff(error) && !/^No (pending|sign-in)/.test(message);
}

/** Whether Cognito refused a sign-in and said why, which may only be because it accepted the same request before. */
export function refusedSignIn(error: unknown): boolean {
  return (error as Problem).name === 'NotAuthorizedException' && !wasCutOff(error);
}

/** Whether Cognito refused the new password itself, and said why. After anything else, it may have been set. */
export function refusedPassword(error: unknown): boolean {
  return REFUSED_PASSWORD.includes((error as Problem).name ?? '') && !wasCutOff(error);
}

/**
 * Says what went wrong when a new password may have been set. It's nothing if
 * Cognito or the library only gave up on this sign-in, since their words, such
 * as "session can only be used once", would confuse.
 */
export function explainDoubt(error: unknown): string | undefined {
  const gaveUp = ['NotAuthorizedException', 'SignInException'].includes((error as Problem).name ?? '');
  return gaveUp && !wasCutOff(error) ? undefined : explain(error);
}

/** Says what went wrong with Cognito, by the error's name. Our own words, except where Cognito's say more. */
export function explain(error: unknown): string {
  const { name = '', message = '', statusCode = 0 } = error as Problem;
  if (error instanceof StorageFailed) {
    return NOT_RENEWED;
  }
  // First, because without a message this looks like an answer that was cut off.
  if (statusCode >= 500) {
    return "Cognito isn't working right now. Try again later.";
  }
  // The same answer for both, so nobody can find out which emails have an account.
  if (
    name === 'UserNotFoundException' ||
    (name === 'NotAuthorizedException' && /incorrect username or password/i.test(message))
  ) {
    return 'The email or password is wrong.';
  }
  if (TOO_MANY.includes(name)) {
    return 'Too many tries. Wait a while, then try again.';
  }
  if (name === 'NetworkError' || name === 'RequestTimeoutError' || wasCutOff(error)) {
    return NO_CONNECTION;
  }
  if (name === 'InvalidPasswordException' || name === 'PasswordHistoryPolicyViolationException') {
    return message;
  }
  if (namesStep(error)) {
    return NEEDS_STEP;
  }
  if (name === 'MissingPolyfill' || name === 'NoSecureRandom') {
    return "You can't sign in securely on this phone, because it can't make secure random numbers.";
  }
  if (statusCode) {
    return `Cognito refused: ${message}`;
  }
  return 'Something went wrong. Try again.';
}
