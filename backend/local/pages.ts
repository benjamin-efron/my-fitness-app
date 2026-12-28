import { type Env, Hono } from 'hono';
import { cors } from 'hono/cors';

/** A page on this computer. Any port, because Expo's can change. */
const LOCAL_PAGE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

/**
 * Lets web pages on this computer use an app, and no others. It answers a browser's preflight
 * request before the app sees it, because one never has a token.
 */
export function letLocalPagesIn<E extends Env>(app: Hono<E>) {
  const outer = new Hono();
  outer.use(cors({ origin: (origin) => (LOCAL_PAGE.test(origin) ? origin : null) }));
  outer.route('/', app);
  return outer;
}
