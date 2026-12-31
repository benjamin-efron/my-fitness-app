import { askWho } from './backend';
import { readSettings } from './settings';
import type { UsableSettings } from './settings';
import { makeServers, STAND_IN_SETTINGS } from '@/testing/servers';
import type { Answer } from '@/testing/servers';

const settings = readSettings(STAND_IN_SETTINGS, 'web') as UsableSettings;

function ask(servers: ReturnType<typeof makeServers>) {
  return askWho(settings, servers.fetch, 'a token');
}

afterEach(() => jest.useRealTimers());

describe('askWho', () => {
  it('gives the ID the backend answers with', async () => {
    const servers = makeServers();
    servers.answer('me', { status: 200, body: { id: 'an-id' } });

    expect(await ask(servers)).toEqual({ id: 'an-id' });
    expect(servers.requests).toHaveLength(1);
    expect(servers.requests[0].url).toMatch(/^http:\/\/127\.0\.0\.1:3000\/me\?[^/]+$/);
    expect(servers.requests[0].headers.get('Authorization')).toBe('Bearer a token');
  });

  // An iPhone can answer from a copy it saved, even after a restart, unless the address is new.
  describe('uses an address it never used before', () => {
    /** Asks with no connection, so for both `me` and the keys, and gives the two addresses. */
    async function addresses(from = askWho): Promise<string[]> {
      const servers = makeServers();
      servers.connected = false;
      const caches: unknown[] = [];
      await from(
        settings,
        (url, init) => {
          caches.push(init.cache);
          return servers.fetch(url, init);
        },
        'a token'
      );
      expect(servers.asked()).toEqual(['me', 'keys']);
      // For browsers, which do what it says.
      expect(caches).toEqual(['no-store', 'no-store']);
      return servers.requests.map(({ url }) => url);
    }

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date('2026-01-02T03:04:05Z') });
    });

    it('when asking twice in the same millisecond', async () => {
      const [me, keys] = await addresses();
      const [meAgain, keysAgain] = await addresses();

      expect(meAgain).not.toBe(me);
      expect(keysAgain).not.toBe(keys);
    });

    it('when asking for the first time after a restart', async () => {
      const afterRestart = () => {
        let fresh = askWho;
        jest.isolateModules(() => {
          fresh = jest.requireActual<typeof import('./backend')>('./backend').askWho;
        });
        return addresses(fresh);
      };

      const [me, keys] = await afterRestart();
      jest.setSystemTime(Date.now() + 1000);
      const [meAgain, keysAgain] = await afterRestart();

      expect(meAgain).not.toBe(me);
      expect(keysAgain).not.toBe(keys);
    });
  });

  it.each<[string, Answer]>([
    ['an error', { status: 500, body: { error: 'broken' } }],
    ['a 503', { status: 503, body: { error: "can't check" } }],
    ['a page', { status: 200, body: '<!DOCTYPE html>' }],
    ['no ID', { status: 200, body: {} }],
    ['an empty ID', { status: 200, body: { id: '' } }],
    ['an ID that is a number', { status: 200, body: { id: 5 } }],
    ['null', { status: 200, body: null }],
    ['an ID with an error', { status: 500, body: { id: 'an-id' } }],
  ])("isn't working when it answers with %s", async (_what, answer) => {
    const servers = makeServers();
    servers.answer('me', answer);

    expect(await ask(servers)).toBe('not working');
  });

  it('is refused with a 401', async () => {
    expect(await ask(makeServers())).toBe('refused');
  });

  it("isn't running when it doesn't answer and Cognito does, even with an error", async () => {
    const servers = makeServers();
    servers.answer('me', 'no answer');

    expect(await ask(servers)).toBe('not running');
    servers.answer('keys', { status: 400, body: 'nonsense' });
    expect(await ask(servers)).toBe('not running');

    const keys = servers.requests.filter(({ what }) => what === 'keys');
    expect(keys).toHaveLength(2);
    expect(keys[0].url).toMatch(
      /^http:\/\/127\.0\.0\.1:3002\/us-east-1_example\/\.well-known\/jwks\.json\?[^/]+$/
    );
    expect([...keys[0].headers.keys()]).toEqual([]);
  });

  it('has no connection when neither answers', async () => {
    const servers = makeServers();
    servers.connected = false;

    expect(await ask(servers)).toBe('no connection');
  });

  it('gives up on an answer that never comes', async () => {
    jest.useFakeTimers();
    const servers = makeServers();
    servers.hold('me');
    servers.hold('keys');
    const answered = jest.fn();
    ask(servers).then(answered);

    await jest.advanceTimersByTimeAsync(14_000);
    expect(servers.asked()).toEqual(['me']);
    await jest.advanceTimersByTimeAsync(2_000);
    expect(servers.asked()).toEqual(['me', 'keys']);
    await jest.advanceTimersByTimeAsync(5_000);

    expect(answered).toHaveBeenCalledWith('no connection');
  });

  it('gives up on an answer that stops halfway', async () => {
    jest.useFakeTimers();
    const answered = jest.fn();
    const halfway = async () => ({ ok: true, status: 200, text: () => new Promise(() => {}) }) as unknown as Response;
    askWho(settings, halfway, 'a token').then(answered);

    await jest.advanceTimersByTimeAsync(16_000);

    expect(answered).toHaveBeenCalledWith('not running');
  });
});
