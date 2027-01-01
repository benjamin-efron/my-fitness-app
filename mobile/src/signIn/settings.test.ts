import { readSettings } from './settings';
import type { Values } from './settings';

const GOOD: Values = {
  EXPO_PUBLIC_API_URL: 'https://api.example.com',
  EXPO_PUBLIC_COGNITO_USER_POOL_ID: 'us-east-1_example',
  EXPO_PUBLIC_COGNITO_CLIENT_ID: 'example',
};

const read = (changes: Values, platform = 'ios') => readSettings({ ...GOOD, ...changes }, platform);
const wrong = (setting: keyof Values) => ({ status: 'wrong', setting });

describe('readSettings', () => {
  it.each(Object.keys(GOOD))('is off when any of the three is missing or empty: %s', (name) => {
    for (const nothing of [undefined, '', ' ']) {
      expect(read({ [name]: nothing })).toEqual({ status: 'missing' });
      expect(read({ [name]: nothing, EXPO_PUBLIC_COGNITO_ENDPOINT: 'nonsense' })).toEqual({ status: 'missing' });
    }
    const others = Object.fromEntries(Object.keys(GOOD).map((other) => [other, 'not / possible']));
    expect(read({ ...others, [name]: '' })).toEqual({ status: 'missing' });
  });

  it('is usable with an https backend and a user pool', () => {
    expect(read({ EXPO_PUBLIC_API_URL: 'https://api.example.com/' })).toEqual({
      status: 'usable',
      apiUrl: 'https://api.example.com',
      userPoolId: 'us-east-1_example',
      clientId: 'example',
      cognitoUrl: 'https://cognito-idp.us-east-1.amazonaws.com',
      standIn: false,
    });
  });

  it.each(['http://api.example.com', 'http://192.168.1.5:3000', 'http://127.0.0.1.example.com'])(
    'refuses a backend over http, except on this computer: %s',
    (address) => expect(read({ EXPO_PUBLIC_API_URL: address })).toEqual(wrong('EXPO_PUBLIC_API_URL'))
  );

  it.each(['http://127.0.0.1:3000', 'http://localhost:3000', 'http://[::1]:3000'])(
    'accepts a backend over http on this computer: %s',
    (address) => expect(read({ EXPO_PUBLIC_API_URL: address })).toMatchObject({ status: 'usable', apiUrl: address })
  );

  it.each([
    'api.example.com',
    'ftp://api.example.com',
    'https://',
    'https://someone@api.example.com',
    'https://api.example.com?a=b',
    'https://api.example.com#a',
  ])("refuses a backend's address that isn't one: %s", (address) =>
    expect(read({ EXPO_PUBLIC_API_URL: address })).toEqual(wrong('EXPO_PUBLIC_API_URL'))
  );

  it.each(['example', 'us-east-1', 'us-east-1_', '_example', 'us-east-1_ex/ample', 'evil.example.com/us-east-1_example'])(
    "refuses a user pool that isn't one: %s",
    (pool) =>
      expect(read({ EXPO_PUBLIC_COGNITO_USER_POOL_ID: pool })).toEqual(wrong('EXPO_PUBLIC_COGNITO_USER_POOL_ID'))
  );

  // Secure storage refuses it in a name, so nobody could sign in.
  it("refuses an app client that isn't one", () => {
    expect(read({ EXPO_PUBLIC_COGNITO_CLIENT_ID: 'not/one' })).toEqual(wrong('EXPO_PUBLIC_COGNITO_CLIENT_ID'));
  });

  it("accepts a user pool as long as Moto's", () => {
    const pool = `us-east-1_example${'0123456789'.repeat(5)}`;
    expect(read({ EXPO_PUBLIC_COGNITO_USER_POOL_ID: pool })).toMatchObject({ status: 'usable', userPoolId: pool });
  });

  it.each(['http://localhost:3002', 'http://127.0.0.1:3002', 'http://[::1]:3002'])(
    'accepts a stand-in on this computer in a browser: %s',
    (address) =>
      expect(read({ EXPO_PUBLIC_COGNITO_ENDPOINT: address }, 'web')).toMatchObject({
        status: 'usable',
        cognitoUrl: address,
        standIn: true,
      })
  );

  it.each(['http://127.0.0.1:3002', 'http://localhost:3002', 'https://cognito-idp.us-east-1.amazonaws.com'])(
    'refuses any stand-in on a phone: %s',
    (address) =>
      expect(read({ EXPO_PUBLIC_COGNITO_ENDPOINT: address })).toEqual(wrong('EXPO_PUBLIC_COGNITO_ENDPOINT'))
  );

  it.each([
    'https://example.com',
    'http://127.0.0.1.example.com',
    'http://127.0.0.1@example.com',
    'http://192.168.1.5:3002',
    'nonsense',
  ])('refuses a stand-in elsewhere: %s', (address) =>
    expect(read({ EXPO_PUBLIC_COGNITO_ENDPOINT: address }, 'web')).toEqual(wrong('EXPO_PUBLIC_COGNITO_ENDPOINT'))
  );

  it('names the wrong setting, without its value', () => {
    const result = read({ EXPO_PUBLIC_API_URL: 'http://api.example.com' });
    expect(JSON.stringify(result)).toContain('EXPO_PUBLIC_API_URL');
    expect(JSON.stringify(result)).not.toContain('example.com');
  });

  it("reads the app's own settings when it's called", () => {
    expect(readSettings()).toEqual({ status: 'missing' });
    const before = { ...process.env };
    Object.assign(process.env, GOOD);
    try {
      expect(readSettings()).toMatchObject({ status: 'usable', clientId: 'example' });
    } finally {
      for (const name of Object.keys(GOOD)) {
        delete process.env[name];
      }
      Object.assign(process.env, before);
    }
  });
});
