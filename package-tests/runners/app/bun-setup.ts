import { setupReactNative } from '../../../bun';

setupReactNative({
  jestSetupFiles: ['./jest-setup.js'],
  platform: process.env.TEST_PLATFORM as 'android' | undefined,
});
