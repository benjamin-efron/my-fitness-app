import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['{src,local}/**/*.test.ts'],
    // A forgotten `test.only` would skip every other test in its file, and still pass.
    allowOnly: false,
  },
});
