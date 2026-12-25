/**
 * This app's own lint rules, which `make check` runs with the rest of lint.
 *
 * To add one, put a file in `rules/` with a test beside it. It's picked up by itself, and
 * its file name is its name. Each file exports:
 *
 * - `files` and `ignores`: where it applies, as paths from the project's root
 * - `rule`: an ordinary ESLint rule. https://eslint.org/docs/latest/extend/custom-rules
 *
 * Run lint with `npm run lint`. `npx expo lint` remembers which files passed, and doesn't notice
 * when one of these rules changes.
 *
 * Write the message for whoever broke the rule, usually an agent: say what to do instead.
 */
const fs = require('node:fs');
const path = require('node:path');

const FOLDER = path.join(__dirname, 'rules');
const files = fs
  .readdirSync(FOLDER)
  .filter((file) => file.endsWith('.js') && !file.endsWith('.test.js'))
  .sort();
const rules = files.map((file) => ({ name: path.basename(file, '.js'), ...require(path.join(FOLDER, file)) }));

const plugin = {
  meta: { name: 'app' },
  rules: Object.fromEntries(rules.map(({ name, rule }) => [name, rule])),
};

/** The settings that turn on every rule, for `eslint.config.js`. */
module.exports = rules.map(({ name, files, ignores = [] }) => ({
  name: `app/${name}`,
  files,
  ignores,
  plugins: { app: plugin },
  rules: { [`app/${name}`]: 'error' },
}));
