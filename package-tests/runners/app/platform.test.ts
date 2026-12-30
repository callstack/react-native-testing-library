import { Platform } from 'react-native';

import { extension } from './file';

test('`Platform.OS` and file extensions use the same platform', () => {
  const platform = process.env.TEST_PLATFORM ?? 'ios';
  expect(Platform.OS).toBe(platform);
  expect(extension).toBe(platform);
});
