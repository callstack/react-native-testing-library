import reactNative from '@callstack/oxlint-preset/react-native';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [reactNative],
  env: reactNative.env,
  ignorePatterns: ['dist/', 'refs/', 'website/', 'examples/', 'codemods/'],
  jsPlugins: ['./scripts/oxlint-plugin-import.mjs'],
  rules: {
    'import-js/no-extraneous-dependencies': [
      'error',
      { devDependencies: ['**/__tests__/**', '**/*.{spec,test}.{js,jsx,ts,tsx}'] },
    ],
    'no-excuses/no-comments': [
      'error',
      { jsdoc: 'public', entries: ['src/index.ts', 'src/pure.ts'] },
    ],
    'quality/no-unknown-returns': 'off',
    'quality/no-unsafe-dictionary-type': 'off',
    'typescript/no-redundant-type-constituents': 'off',
  },
});
