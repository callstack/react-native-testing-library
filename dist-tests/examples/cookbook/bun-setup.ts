import { setupReactNativeTesting } from '@testing-library/react-native/bun';
import { expect } from 'bun:test';

// `expo-router/testing-library` uses the `expect` global, but Bun has it only in test files
Object.assign(globalThis, { expect });

setupReactNativeTesting({
  jestSetupFiles: ['./jest-expo-setup.js'],
  platform: process.env.TEST_PLATFORM === 'android' ? 'android' : 'ios',
});
