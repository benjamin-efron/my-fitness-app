import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { type AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { createInterface } from 'node:readline';
import { expect, onTestFinished, test } from 'vitest';

/** Starts the real backend in Node, and returns it once it's listening, with its address. */
async function startBackend(settings: NodeJS.ProcessEnv = {}) {
  // Port 0 asks for any free port, so this works while `make start` is running.
  const backend = spawn('node', ['src/index.ts'], {
    env: { ...process.env, DOCS: '', OTEL_EXPORTER_OTLP_ENDPOINT: '', ...settings, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  onTestFinished(() => {
    backend.kill('SIGKILL');
  });

  const [line] = (await once(createInterface(backend.stdout), 'line')) as [string];
  const url = /http:\S+/.exec(line)?.[0] ?? '';
  return { backend, url };
}

// Vitest compiles TypeScript its own way, so only this shows that Node can run it as it is.
test('Node starts the backend without a build step, and it answers requests', async () => {
  const { url } = await startBackend();

  const response = await fetch(`${url}/health`);

  expect(response.status).toBe(200);
});

test('the docs are only there when DOCS is on', async () => {
  const [usual, withDocs] = await Promise.all([startBackend(), startBackend({ DOCS: 'on' })]);

  for (const path of ['/docs', '/docs/openapi.json', '/llms.txt']) {
    expect((await fetch(usual.url + path)).status).toBe(404);
    expect((await fetch(withDocs.url + path)).status).toBe(200);
  }
});

test('it sends its traces to the endpoint, without anything private', async () => {
  const received: Buffer[] = [];
  const receiver = createServer((request, response) => {
    void buffer(request).then((body) => {
      received.push(body);
      response.end();
    });
  });
  await once(receiver.listen(0, '127.0.0.1'), 'listening');
  onTestFinished(() => void receiver.close());
  const { port } = receiver.address() as AddressInfo;

  const { backend, url } = await startBackend({
    OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${String(port)}`,
  });
  await fetch(`${url}/private-path?token=private-query`);
  backend.kill('SIGTERM');
  await once(backend, 'exit');

  const sent = Buffer.concat(received).toString('latin1');
  expect(sent).toContain('GET /*');
  expect(sent).not.toContain('private-');
});

test('it stops within a few seconds when nothing is there to receive its traces', async () => {
  const { backend, url } = await startBackend({
    OTEL_EXPORTER_OTLP_ENDPOINT: 'http://127.0.0.1:9',
  });
  await fetch(`${url}/health`);

  const started = Date.now();
  backend.kill('SIGTERM');
  await once(backend, 'exit');

  expect(Date.now() - started).toBeLessThan(3000);
});

// Docker sends SIGTERM to stop a container, and Ctrl+C sends SIGINT.
test.each(['SIGTERM', 'SIGINT'] as const)('%s shuts the backend down cleanly', async (signal) => {
  const { backend, url } = await startBackend();
  await fetch(`${url}/health`);

  backend.kill(signal);
  const [code, killedBy] = (await once(backend, 'exit')) as [number | null, string | null];

  expect({ code, killedBy }).toEqual({ code: 0, killedBy: null });
});
