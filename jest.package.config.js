const baseConfig = require('./jest.config');

// Tests the built package in `dist/` through its public entries. Run `pnpm build` first.
module.exports = {
  ...baseConfig,
  roots: ['<rootDir>/package-tests'],
  testPathIgnorePatterns: [],
  setupFilesAfterEnv: [],
  moduleNameMapper: {
    '^@testing-library/react-native$': '<rootDir>',
    '^@testing-library/react-native/(.*)$': '<rootDir>/$1',
  },
};
