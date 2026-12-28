import { spawn } from 'node:child_process';
import { once } from 'node:events';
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
