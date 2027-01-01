/**
 * The sign-in module: signing in with Cognito, staying signed in, and asking
 * the backend who it is. Screens and other code outside this folder import from
 * here only. It's the only part of the app that uses the network, and nothing
 * happens until a screen opens it. See `openspec/specs/sign-in/spec.md`.
 */
export { readSettings } from './settings';
export type { Settings, UsableSettings, Values } from './settings';
export { useSignIn } from './useSignIn';
