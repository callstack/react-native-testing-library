import { setupReactNativeTesting } from '@testing-library/react-native/bun';

setupReactNativeTesting({
  jestSetupFiles: ['./jest-setup.ts'],
  platform: process.env.TEST_PLATFORM === 'android' ? 'android' : 'ios',
});
