import '@testing-library/react-native/modern-types';

import { configure, fireEvent, render, screen } from '@testing-library/react-native';
import * as React from 'react';
import { TextInput } from 'react-native';

test('switches fireEvent to the modern event system and its types', async () => {
  configure({ eventSystem: 'modern' });
  const onFocus = jest.fn();
  await render(<TextInput testID="input" onFocus={onFocus} />);
  const input = screen.getByTestId('input');

  await fireEvent(input, 'focus', { nativeEvent: {} });
  expect(onFocus).toHaveBeenCalledTimes(1);

  // @ts-expect-error modern `fireEvent` does not accept text. Fails if the published types stay legacy.
  await expect(fireEvent(input, 'changeText', 'Hello')).rejects.toThrow(
    'Use fireEvent.changeText()',
  );
});
