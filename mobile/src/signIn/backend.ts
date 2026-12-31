import type { UsableSettings } from './settings';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** What the backend says about whoever's access token this is, or why it doesn't. */
export type Answer = { id: string } | 'refused' | 'not working' | 'not running' | 'no connection';

// Hosted, the first request in a while can be slow.
const BACKEND_WAIT_MS = 15_000;
const COGNITO_WAIT_MS = 5_000;

/** Gives up on `work` after a while, and tells it to stop. */
async function within<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('No answer in time'));
      controller.abort();
    }, ms);
  });
  try {
    return await Promise.race([work(controller.signal), tooLate]);
  } finally {
    clearTimeout(timer);
  }
}

/** The ID in an answer, or `null` if it has none, such as a page instead of JSON. */
function idIn(answer: string): { id: string } | null {
  try {
    const { id } = JSON.parse(answer);
    return typeof id === 'string' && id !== '' ? { id } : null;
  } catch {
    return null;
  }
}

let made = 0;

/**
 * The address with a query that was never used before, so that nothing can
 * answer from a saved copy. On an iPhone, Expo's `fetch` ignores `no-store`,
 * and iOS keeps its copies after a restart, which is why the time is in it.
 * Browsers do what `no-store` says, so requests have that too.
 */
function fresh(address: string): string {
  made += 1;
  return `${address}?fresh=${Date.now()}-${made}`;
}

/** Asks the backend whose access token this is. Never throws. */
export async function askWho(settings: UsableSettings, fetch: Fetch, accessToken: string): Promise<Answer> {
  try {
    return await within(BACKEND_WAIT_MS, async (signal) => {
      const response = await fetch(fresh(`${settings.apiUrl}/me`), {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
        signal,
      });
      if (response.status === 401) {
        return 'refused';
      }
      if (response.status !== 200) {
        return 'not working';
      }
      return idIn(await response.text()) ?? 'not working';
    });
  } catch {
    return (await reachesCognito(settings, fetch)) ? 'not running' : 'no connection';
  }
}

/** Asks for the user pool's public keys, only to see if anything answers. */
async function reachesCognito(settings: UsableSettings, fetch: Fetch): Promise<boolean> {
  try {
    const keys = `${settings.cognitoUrl}/${settings.userPoolId}/.well-known/jwks.json`;
    await within(COGNITO_WAIT_MS, (signal) => fetch(fresh(keys), { cache: 'no-store', signal }));
    return true;
  } catch {
    return false;
  }
}
