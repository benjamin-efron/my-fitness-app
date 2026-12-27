import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { expect, onTestFinished, test } from 'vitest';

// Vitest compiles TypeScript its own way, so only this shows that Node can run it as it is.
test('Node starts the backend without a build step, and it answers requests', async () => {
  // Port 0 asks for any free port, so this works while `make start` is running.
  const backend = spawn('node', ['src/index.ts'], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  onTestFinished(() => {
    backend.kill();
  });

  const [line] = (await once(createInterface(backend.stdout), 'line')) as [string];
  const url = /http:\S+/.exec(line)?.[0];
  const response = await fetch(`${url ?? ''}/health`);

  expect(response.status).toBe(200);
});
