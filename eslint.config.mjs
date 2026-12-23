import { fixupPluginRules } from '@eslint/compat';
import pluginJest from 'eslint-plugin-jest';
import tseslint from 'typescript-eslint';

import { filesWithComments } from './eslint-rules/files-with-comments.mjs';
import localPlugin from './eslint-rules/no-comments.mjs';

// `@callstack/eslint-config` clears the option schema of ESLint's core `no-unused-expressions` rule
// when it loads. `typescript-eslint` loads its rules lazily and copies that schema, so load its
// version of the rule first.
void tseslint.plugin.rules['no-unused-expressions'];
const { default: callstackConfig } = await import('@callstack/eslint-config/react-native.flat.js');

const additionalTestBlockFunctions = ['testGateReact19_2'];

const patchedCallstackConfig = callstackConfig.map((configItem) => {
  if (!configItem.plugins?.react) {
    return configItem;
  }

  return {
    ...configItem,
    plugins: {
      ...configItem.plugins,
      react: fixupPluginRules(configItem.plugins.react),
    },
  };
});

export default [
  {
    ignores: [
      'dist/',
      'refs/',
      'experiments-rtl/',
      'website/',
      'eslint.config.mjs',
      'jest-setup.ts',
    ],
  },
  ...patchedCallstackConfig,
  ...tseslint.configs.strict,
  {
    rules: {
      'no-console': 'error',
      'import/order': 'off',
      'prettier/prettier': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: filesWithComments,
    plugins: {
      local: localPlugin,
    },
    rules: {
      'local/no-comments': ['error', { entries: ['src/index.ts', 'src/matchers/types.ts'] }],
      'local/no-comments-disable-reason': 'error',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/test-utils/**'],
    plugins: {
      jest: pluginJest,
    },
    rules: {
      'react/no-multi-comp': 'off',
      'react-native/no-color-literals': 'off',
      'react-native/no-inline-styles': 'off',
      'react-native/no-raw-text': 'off',
      'react-native-a11y/has-valid-accessibility-descriptors': 'off',
      'react-native-a11y/has-valid-accessibility-ignores-invert-colors': 'off',
      'react-native-a11y/has-valid-accessibility-value': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      'jest/expect-expect': ['error', { additionalTestBlockFunctions }],
      'jest/no-standalone-expect': ['error', { additionalTestBlockFunctions }],
    },
  },
];
