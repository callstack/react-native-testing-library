import * as React from 'react';
import { Text } from 'react-native';
import { getReadCount } from 'screen-lib';

import { render } from '../../..';

test('`render()` does not read the `screen` export of other packages', async () => {
  const readCount = getReadCount();
  await render(<Text>Hello</Text>);
  expect(getReadCount()).toBe(readCount);
});
