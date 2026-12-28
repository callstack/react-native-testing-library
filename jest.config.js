module.exports = {
  preset: '@react-native/jest-preset',
  setupFilesAfterEnv: ['./jest-setup.ts'],
  testPathIgnorePatterns: ['dist/', 'examples/', 'codemods/', 'package-tests/'],
  modulePathIgnorePatterns: ['<rootDir>/refs/'],
  testTimeout: 60000,
  transformIgnorePatterns: [
    '/node_modules/(?!(\\.pnpm/[^/]+/node_modules/)?(@react-native|react-native)/).*/',
  ],
  snapshotSerializers: ['@relmify/jest-serializer-strip-ansi/always'],
  clearMocks: true,
  collectCoverageFrom: [
    'src/**/*.{js,jsx,ts,tsx}',
    '!src/**/__tests__/**',
    '!src/**/*.test.js',
    '!src/test-utils/**', // Exclude setup files
  ],
};
