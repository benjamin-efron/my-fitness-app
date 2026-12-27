import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';

// Vitest compiles TypeScript its own way, so only this shows that Node can run it as it is.
test('Node runs the backend without a build step', () => {
  const output = execFileSync('node', ['src/index.ts'], { encoding: 'utf8' });

  expect(output).toContain('The backend runs');
});
