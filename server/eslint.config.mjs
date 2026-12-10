import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// `.mjs` on purpose: the server package is CommonJS, and the shared configs are ESM.
export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: globals.node,
      parserOptions: { sourceType: 'module' },
    },
    rules: {
      // pino is the logger. The exceptions (CLI seed output, env validation
      // before the logger exists, the dev mailer) say so with a directive, so
      // a leftover console.log in a service fails the gate instead of shipping.
      'no-console': 'error',
      // The codebase throws AppError with a stable code; that is the contract.
      // A caught-and-rethrown error usually loses the code, so unused bindings
      // are the signal to look, not a style rule.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
);
