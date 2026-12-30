const {
  projects: [baseConfig],
} = require('./jest.config');

// Tests the built package in `dist/` through its public entries. Run `pnpm build` first.
module.exports = {
  ...baseConfig,
  roots: ['<rootDir>/dist-tests'],
  testPathIgnorePatterns: ['dist-tests/examples/', 'dist-tests/runners/'],
  setupFilesAfterEnv: [],
  // Run the package code as published. Babel would hide syntax that breaks for users.
  transformIgnorePatterns: [
    ...baseConfig.transformIgnorePatterns,
    '<rootDir>/dist/',
    '<rootDir>/(matchers|pure)\\.js$',
  ],
  moduleNameMapper: {
    '^@testing-library/react-native$': '<rootDir>',
    '^@testing-library/react-native/(.*)$': '<rootDir>/$1',
  },
};
