// Internal path without a public contract, but `vitest-native` registers the nested text host through it.
import { HOST_TEXT_NAMES } from '@testing-library/react-native/dist/helpers/host-component-names';
import { render, screen } from '@testing-library/react-native/pure';
import * as React from 'react';

test('renders text in a host component registered as a text host', async () => {
  HOST_TEXT_NAMES.push('RCTVirtualText');

  await render(React.createElement('RCTVirtualText', null, 'Hello'));

  expect(screen.getByText('Hello')).toBeTruthy();
});
