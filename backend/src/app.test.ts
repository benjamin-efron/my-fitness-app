import { expect, test } from 'vitest';
import { app } from './app.ts';

test('GET /health says the backend is up', async () => {
  const response = await app.request('/health');

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('a route that does not exist is a 404', async () => {
  const response = await app.request('/nothing-here');

  expect(response.status).toBe(404);
});
