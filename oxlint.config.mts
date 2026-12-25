import reactNative from '@callstack/oxlint-preset/react-native';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [reactNative],
  env: reactNative.env,
  options: { ...reactNative.options, reportUnusedDisableDirectives: 'off' },
  ignorePatterns: ['dist/', 'refs/', 'website/', 'examples/', 'codemods/'],
  jsPlugins: ['./scripts/oxlint-plugin-import.mjs'],
  rules: {
    'max-params': 'off',
    'import-js/no-extraneous-dependencies': [
      'error',
      { devDependencies: ['**/__tests__/**', '**/*.{spec,test}.{js,jsx,ts,tsx}'] },
    ],
    complexity: 'off',
    eqeqeq: 'off',
    'import/no-cycle': 'off',
    'no-excuses/no-comments': 'off',
    'quality/no-unknown-returns': 'off',
    'quality/no-unsafe-dictionary-type': 'off',
    'typescript/await-thenable': 'off',
    'typescript/no-deprecated': 'off',
    'typescript/no-explicit-any': 'off',
    'typescript/no-misused-promises': 'off',
    'typescript/no-redundant-type-constituents': 'off',
    'typescript/prefer-promise-reject-errors': 'off',
    'typescript/restrict-template-expressions': 'off',
  },
});
