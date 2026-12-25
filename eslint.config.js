// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");
const appRules = require('./lint');

module.exports = defineConfig([
  expoConfig,
  appRules,
  {
    ignores: ["dist/*", ".claude/worktrees/*"],
  }
]);
