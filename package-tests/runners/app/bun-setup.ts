import { setupReactNative } from '../../../bun';

setupReactNative({
  jestSetupFiles: ['./jest-setup.js', './jest-setup-imports.ts', './jest-setup-globals.ts'],
  platform: process.env.TEST_PLATFORM as 'android' | undefined,
});
