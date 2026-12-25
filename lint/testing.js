const { Linter } = require('eslint');

const config = require('../eslint.config.js');

/**
 * What our own rules say about `code` if it were in the file at `filename`, as `rule: message`.
 * It uses the project's real settings, so it also tests that a rule is on, and where.
 */
function lint(filename, code) {
  const messages = new Linter({ cwd: process.cwd() }).verify(code, config, { filename });
  // Without this, code that can't be read would look like code with nothing wrong.
  const broken = messages.find(({ fatal }) => fatal);
  if (broken) {
    throw new Error(`${filename}: ${broken.message}`);
  }
  return messages.filter(({ ruleId }) => ruleId?.startsWith('app/')).map(({ ruleId, message }) => `${ruleId}: ${message}`);
}

module.exports = { lint };
