import { StorageFailed } from './storage';

/** What the user reads when something fails. */

export const NEEDS_STEP = "Your account needs a step this app doesn't have, so you can't sign in here.";
export const TOOK_TOO_LONG = 'That took too long. Sign in again with the temporary password, then choose a new one.';
export const NOT_SAVED = "Your sign-in couldn't be saved in this phone's secure storage, so you're not signed in. Try again.";
export const NEW_PASSWORD_NOT_SAVED =
  "Your new password works from now on, but your sign-in couldn't be saved in this phone's secure storage. Sign in again with the new password.";
export const NOT_RENEWED = "Your sign-in was renewed, but couldn't be saved in this phone's secure storage. Try again.";
export const ENDED = 'You were signed out, because Cognito no longer accepts this sign-in. Sign in again.';
export const NOT_REMOVED = "Your sign-in couldn't be removed from this phone, so you're still signed in. Try again.";

export const NO_CONNECTION = "There's no connection. Try again once you're online.";
export const BACKEND_PROBLEMS = {
  refused: "The backend doesn't accept this sign-in. Try signing out and in again.",
  'not working': "The backend isn't working right now. Try again later.",
  'not running': "The backend isn't running, so it can't say who you are. Try again later.",
  'no connection': NO_CONNECTION,
};

const TOO_MANY = ['TooManyRequestsException', 'LimitExceededException', 'TooManyFailedAttemptsException'];

type Problem = { name?: string; message?: string; statusCode?: number };

/** While choosing a new password, whether Cognito has given up on this sign-in. */
export function tookTooLong(error: unknown): boolean {
  const { name, message = '' } = error as Problem;
  // The library throws the second when it has forgotten the sign-in, and also for a step it doesn't know.
  return name === 'NotAuthorizedException' || (name === 'SignInException' && /^No (pending|sign-in)/.test(message));
}

/** Says what went wrong with Cognito, by the error's name. Our own words, except where Cognito's say more. */
export function explain(error: unknown): string {
  const { name = '', message = '', statusCode = 0 } = error as Problem;
  if (error instanceof StorageFailed) {
    return NOT_RENEWED;
  }
  // The same answer for both, so nobody can find out which emails have an account.
  if (
    name === 'UserNotFoundException' ||
    (name === 'NotAuthorizedException' && /incorrect username or password/i.test(message))
  ) {
    return 'The email or password is wrong.';
  }
  if (name === 'InvalidPasswordException' || name === 'PasswordHistoryPolicyViolationException') {
    return message;
  }
  if (TOO_MANY.includes(name)) {
    return 'Too many tries. Wait a while, then try again.';
  }
  if (name === 'NetworkError' || name === 'RequestTimeoutError') {
    return NO_CONNECTION;
  }
  if (statusCode >= 500) {
    return "Cognito isn't working right now. Try again later.";
  }
  if (name === 'SignInException') {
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
