import { reactNativeTesting } from '@testing-library/react-native/vitest';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    reactNativeTesting({
      jestSetupFiles: ['./jest-expo-setup.js'],
      platform: process.env.TEST_PLATFORM === 'android' ? 'android' : 'ios',
    }),
  ],
  test: { globals: true, setupFiles: ['./jest-global.ts', './jest-setup.ts'] },
});
