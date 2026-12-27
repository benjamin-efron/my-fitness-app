import { Hono } from 'hono';

/** The backend's routes. Starting a server is index.ts's job, so tests can call these without one. */
export const app = new Hono();

app.get('/health', (c) => c.json({ status: 'ok' }));
