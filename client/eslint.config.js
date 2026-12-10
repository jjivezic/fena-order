import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    // `recommended-latest` bundles the compiler-powered rules (purity,
    // immutability, set-state-in-render, ...) with rules-of-hooks and
    // exhaustive-deps. They are what turns a silently skipped optimisation into
    // a reported problem.
    rules: reactHooks.configs['recommended-latest'].rules,
  },
);
