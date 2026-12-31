import { globSync, readFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

const SRC = resolve(import.meta.dirname, '../src');

// Everything here trusts Moto's keys, which are public. So the ordinary backend can't use any of it.
test('nothing in src/ imports from outside it', () => {
  const files = globSync('**/*.ts', { cwd: SRC }).map((file) => resolve(SRC, file));
  expect(files).toContain(resolve(SRC, 'index.ts'));

  const outside = files.flatMap((file) =>
    // This finds every kind of import, including `await import('...')`.
    ts
      .preProcessFile(readFileSync(file, 'utf8'))
      .importedFiles.map(({ fileName }) => fileName)
      .filter((name) => /^[./]|^file:/.test(name))
      .filter((name) => !resolve(dirname(file), name).startsWith(SRC + sep))
      .map((name) => `${file} imports ${name}`),
  );

  expect(outside).toEqual([]);
});
