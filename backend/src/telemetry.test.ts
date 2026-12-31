import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from './app.ts';
import { startTelemetry, withoutPrivateData } from './telemetry.ts';
import { checkPoolToken, expiredTokenFor, tokenFor } from './testing/tokens.ts';

const recorded = new InMemorySpanExporter();
const telemetry = startTelemetry(
  new SimpleSpanProcessor({ exporter: withoutPrivateData(recorded) }),
);

const app = createApp(checkPoolToken());
const token = tokenFor('private-person');

app.post('/test/fails/:id', async (c) => {
  // The second line of the message is made to look like part of the stack trace.
  const error = new TypeError(`Can't save ${await c.req.text()}\n    at private-value:1:2`);
  throw Object.assign(error, { code: 'private-code' });
});

beforeEach(() => {
  recorded.reset();
});
afterAll(() => telemetry.stop());

test('a request is recorded with its route, status and time', async () => {
  await app.request('/health');

  const [span] = recorded.getFinishedSpans();
  expect(span).toMatchObject({
    name: 'GET /health',
    attributes: {
      'http.request.method': 'GET',
      'http.route': '/health',
      'http.response.status_code': 200,
    },
  });
  expect(span?.resource.attributes['service.name']).toBe('simplefitness-backend');
});

test('an error is recorded with its type and where it happened', async () => {
  await app.request('/test/fails/7', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: 'x',
  });

  const [span] = recorded.getFinishedSpans();
  expect(span?.attributes).toMatchObject({
    'http.route': '/test/fails/:id',
    'http.response.status_code': 500,
  });
  expect(span?.attributes['error.type']).toBe('TypeError');
  const error = span?.events.find(({ name }) => name === 'exception');
  expect(error?.attributes?.['exception.stacktrace']).toContain('telemetry.test.ts');
});

function everythingRecorded() {
  return JSON.stringify(
    recorded.getFinishedSpans().map(({ name, attributes, events, status, links, resource }) => {
      return { name, attributes, events, status, links, resource: resource.attributes };
    }),
  );
}

test('a refused request is recorded with its route, and without its token', async () => {
  const expired = expiredTokenFor('private-person');
  await app.request('/me', { headers: { authorization: `Bearer ${expired}` } });

  expect(recorded.getFinishedSpans()).toMatchObject([
    {
      name: 'GET /me',
      attributes: { 'http.route': '/me', 'http.response.status_code': 401 },
    },
  ]);
  for (const part of [...expired.split('.'), 'private-']) {
    expect(everythingRecorded()).not.toContain(part);
  }
});

test('nothing private is recorded, wherever it was in the request', async () => {
  await app.request('/test/fails/private-id?token=private-query', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, cookie: 'private-cookie' },
    body: 'private-body',
  });
  await app.request('/no-such-page/private-path');

  expect(recorded.getFinishedSpans()).toHaveLength(2);
  expect(everythingRecorded()).not.toContain('private-');
  for (const part of token.split('.')) expect(everythingRecorded()).not.toContain(part);
});
