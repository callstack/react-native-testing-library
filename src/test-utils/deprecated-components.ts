import type * as React from 'react';
import * as ReactNative from 'react-native';

export const Button = ReactNative.Button;
export const TouchableHighlight = ReactNative.TouchableHighlight;
export const TouchableNativeFeedback = ReactNative.TouchableNativeFeedback;
export const TouchableOpacity = ReactNative.TouchableOpacity;

// External fact: React Native declares this component as a function, so its deprecation is also on the call signature.
// Without this type, `typescript/no-deprecated` reports each JSX use.
export const TouchableWithoutFeedback: React.ComponentType<
  React.ComponentProps<typeof ReactNative.TouchableWithoutFeedback>
> = ReactNative.TouchableWithoutFeedback;
