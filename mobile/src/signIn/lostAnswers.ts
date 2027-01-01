import type { Fetch } from './backend';

/** The steps of signing in, as Cognito calls them. */
const STEPS = ['InitiateAuth', 'RespondToAuthChallenge'];

/** What a request asks Cognito for, such as `InitiateAuth`. */
function operationOf({ headers }: RequestInit): string {
  return new Headers(headers).get('X-Amz-Target')?.split('.').pop() ?? '';
}

/**
 * A `fetch` for the library that notices when an answer to a step of signing in
 * is lost. The library sends the same request again by itself and only reports
 * the last failure, so a refusal may only mean that Cognito accepted the first
 * one. Never keeps or logs what's sent, since a password can be in it.
 */
export function noticeLostAnswers(fetch: Fetch) {
  let step = '';
  let lost = false;

  /** Does the work, and notices if it fails. */
  async function watch<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      lost = true;
      throw error;
    }
  }

  return {
    async fetch(url: string, init: RequestInit): Promise<Response> {
      const operation = operationOf(init);
      // The library can still be cancelling or renewing an old sign-in, which says nothing about this one.
      if (!STEPS.includes(operation)) {
        return fetch(url, init);
      }
      if (operation !== step) {
        step = operation;
        lost = false;
      }
      const response = await watch(() => fetch(url, init));
      // All that the library uses. It's a new object because on an iPhone the answer is a native one.
      return {
        ok: response.ok,
        status: response.status,
        headers: response.headers,
        // `json()` also fails for a whole answer that isn't JSON, such as a web page, which isn't a lost one.
        json: async () => JSON.parse(await watch(() => response.text())),
      } as Response;
    },
    /** Forgets everything, before a new try, which can start with the same step as the last one. */
    startOver(): void {
      step = '';
      lost = false;
    },
    /** Whether an answer was lost in the latest step. */
    lostAnswer: () => lost,
  };
}
