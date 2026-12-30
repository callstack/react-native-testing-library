import { Platform } from 'react-native';

import { extension } from './file';
import { folderExtension } from './folder';

test('`Platform.OS` and file extensions use the same platform', () => {
  const platform = process.env.TEST_PLATFORM ?? 'ios';
  expect(Platform.OS).toBe(platform);
  expect(extension).toBe(platform);
});

test('a folder with only platform `index` files can be imported', () => {
  expect(folderExtension).toBe(process.env.TEST_PLATFORM ?? 'ios');
});
