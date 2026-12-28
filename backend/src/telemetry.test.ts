import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { app } from './app.ts';
import { startTelemetry, withoutPrivateData } from './telemetry.ts';

const recorded = new InMemorySpanExporter();
const telemetry = startTelemetry(
  new SimpleSpanProcessor({ exporter: withoutPrivateData(recorded) }),
);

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
  await app.request('/test/fails/7', { method: 'POST', body: 'x' });

  const [span] = recorded.getFinishedSpans();
  expect(span?.attributes).toMatchObject({
    'http.route': '/test/fails/:id',
    'http.response.status_code': 500,
  });
  expect(span?.attributes['error.type']).toBe('TypeError');
  const error = span?.events.find(({ name }) => name === 'exception');
  expect(error?.attributes?.['exception.stacktrace']).toContain('telemetry.test.ts');
});

test('nothing private is recorded, wherever it was in the request', async () => {
  await app.request('/test/fails/private-id?token=private-query', {
    method: 'POST',
    headers: { authorization: 'Bearer private-token', cookie: 'private-cookie' },
    body: 'private-body',
  });
  await app.request('/no-such-page/private-path');

  const spans = recorded.getFinishedSpans();
  expect(spans).toHaveLength(2);
  const everything = JSON.stringify(
    spans.map(({ name, attributes, events, status, links, resource }) => {
      return { name, attributes, events, status, links, resource: resource.attributes };
    }),
  );
  expect(everything).not.toContain('private-');
});
