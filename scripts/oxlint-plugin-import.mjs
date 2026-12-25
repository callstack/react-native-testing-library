// The entry point of `eslint-plugin-import` needs `eslint`, which this repo does not install.
// This rule does not need it, so load only the rule.
import noExtraneousDependencies from 'eslint-plugin-import/lib/rules/no-extraneous-dependencies.js';

export default {
  meta: { name: 'import-js' },
  rules: { 'no-extraneous-dependencies': noExtraneousDependencies },
};
