import { Platform } from 'react-native';

/**
 * Where the backend and the user pool are, which the app is built with. None of
 * it is secret. Without the first three the app works, and doesn't offer
 * signing in. The names are used by builds outside this repo too.
 */
export type Values = {
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_COGNITO_USER_POOL_ID?: string;
  EXPO_PUBLIC_COGNITO_CLIENT_ID?: string;
  /** A stand-in for Cognito, only for testing in a browser. */
  EXPO_PUBLIC_COGNITO_ENDPOINT?: string;
};

export type UsableSettings = {
  status: 'usable';
  /** The backend's address, with no `/` at the end. */
  apiUrl: string;
  userPoolId: string;
  clientId: string;
  /** Cognito's address, or its stand-in's, with no `/` at the end. */
  cognitoUrl: string;
  standIn: boolean;
};

export type Settings = UsableSettings | { status: 'missing' } | { status: 'wrong'; setting: keyof Values };

const USER_POOL = /^([a-z]{2}(?:-[a-z]+)+-\d+)_[A-Za-z0-9]+$/;
const CLIENT = /^\w+$/;
const THIS_COMPUTER = ['localhost', '127.0.0.1', '[::1]'];

/** The parts of an address the app could use, or `null`. */
function parse(address: string): URL | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  const extras = url.username || url.password || url.search || url.hash;
  const possible = url.hostname && (url.protocol === 'https:' || url.protocol === 'http:');
  return possible && !extras ? url : null;
}

const isThisComputer = (url: URL) => THIS_COMPUTER.includes(url.hostname);
const withoutSlash = (address: string) => address.replace(/\/+$/, '');

function appValues(): Values {
  // Expo only puts these in the app where the code has the whole name.
  return {
    EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
    EXPO_PUBLIC_COGNITO_USER_POOL_ID: process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID,
    EXPO_PUBLIC_COGNITO_CLIENT_ID: process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID,
    EXPO_PUBLIC_COGNITO_ENDPOINT: process.env.EXPO_PUBLIC_COGNITO_ENDPOINT,
  };
}

/**
 * Says whether the app can sign anyone in, and with what. A wrong setting is
 * named without its value.
 */
export function readSettings(values: Values = appValues(), platform: string = Platform.OS): Settings {
  const apiUrl = values.EXPO_PUBLIC_API_URL?.trim();
  const userPoolId = values.EXPO_PUBLIC_COGNITO_USER_POOL_ID?.trim();
  const clientId = values.EXPO_PUBLIC_COGNITO_CLIENT_ID?.trim();
  const endpoint = values.EXPO_PUBLIC_COGNITO_ENDPOINT?.trim();
  if (!apiUrl || !userPoolId || !clientId) {
    return { status: 'missing' };
  }

  const api = parse(apiUrl);
  if (!api || (api.protocol !== 'https:' && !isThisComputer(api))) {
    return { status: 'wrong', setting: 'EXPO_PUBLIC_API_URL' };
  }
  const region = USER_POOL.exec(userPoolId)?.[1];
  if (!region) {
    return { status: 'wrong', setting: 'EXPO_PUBLIC_COGNITO_USER_POOL_ID' };
  }
  if (!CLIENT.test(clientId)) {
    return { status: 'wrong', setting: 'EXPO_PUBLIC_COGNITO_CLIENT_ID' };
  }
  if (endpoint) {
    // The password is sent to a stand-in, so it's never allowed on a phone, or anywhere but this computer.
    const standIn = parse(endpoint);
    if (platform !== 'web' || !standIn || !isThisComputer(standIn)) {
      return { status: 'wrong', setting: 'EXPO_PUBLIC_COGNITO_ENDPOINT' };
    }
  }
  return {
    status: 'usable',
    apiUrl: withoutSlash(apiUrl),
    userPoolId,
    clientId,
    cognitoUrl: endpoint ? withoutSlash(endpoint) : `https://cognito-idp.${region}.amazonaws.com`,
    standIn: Boolean(endpoint),
  };
}
