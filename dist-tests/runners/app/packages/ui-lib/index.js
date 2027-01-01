import { getPlainValue } from 'plain-lib';
import * as React from 'react';
import { Text } from 'react-native';

import { getInsets } from './insets';

export { getInsets };

export function Insets() {
  return <Text>{`${getInsets()} ${getPlainValue()}`}</Text>;
}
