const fs = require('node:fs');
const path = require('node:path');

const { onImport } = require('../imports');

const SRC = path.join(__dirname, '..', '..', 'src');

/** The folder in `src/` that a path is in, and the rest of the path. */
function split(file) {
  const [folder, ...rest] = path.relative(SRC, file).split(path.sep);
  return { folder, inside: rest.join('/') };
}

/** A folder in `src/` with an `index.ts` is a module. `src/app` has an `index.tsx`, which is a screen. */
function isModule(folder) {
  return fs.existsSync(path.join(SRC, folder, 'index.ts'));
}

module.exports = {
  files: ['src/**'],
  rule: {
    meta: {
      type: 'problem',
      docs: { description: "Code outside a module uses only what the module's index exports" },
      messages: {
        inside:
          "Import from '@/{{folder}}' instead, because code outside src/{{folder}}/ can only use what its index.ts exports. If what you need isn't exported, export it there.",
      },
      schema: [],
    },
    create: (context) =>
      onImport((source, node) => {
        let file;
        if (source.startsWith('@/')) {
          file = path.join(SRC, source.slice(2));
        } else if (source.startsWith('.')) {
          file = path.resolve(path.dirname(context.filename), source);
        } else {
          return; // A package
        }
        const { folder, inside } = split(file);
        if (inside && inside !== 'index' && folder !== split(context.filename).folder && isModule(folder)) {
          context.report({ node, messageId: 'inside', data: { folder } });
        }
      }),
  },
};
