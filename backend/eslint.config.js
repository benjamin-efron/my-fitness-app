import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    files: ['**/*.ts'],
    // These rules use the types, so they catch mistakes such as a promise nobody awaits.
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.property.name='all'][callee.object.name!='Promise']",
          message:
            "Hono can't tell app.all() from middleware, so the route would be missing from the docs without a test noticing. Use createRoute and app.openapi, once for each method.",
        },
      ],
    },
  },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
]);
