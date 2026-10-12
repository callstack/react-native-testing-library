import * as React from 'react';
import { View } from 'react-native';

import { fireEvent, render, screen } from '../../..';
import { runInLegacyEventSystem } from '../../../test-utils/event-system';

// Modern `fireEvent` doesn't call props of composite components.
runInLegacyEventSystem();

type TriggerProps = { onPress: () => void };

function MemoizedHost(_props: TriggerProps) {
  return React.useMemo(() => <View testID="trigger" />, []);
}

const MemoizedView = React.memo(function MemoizedView() {
  return <View testID="trigger" />;
});

function MemoizedChild(_props: TriggerProps) {
  return <MemoizedView />;
}

// Ref: https://github.com/callstack/react-native-testing-library/issues/1961
test.each([
  ['a memoized host element', MemoizedHost],
  ['a memoized child', MemoizedChild],
])('fireEvent calls onPress from the latest render through %s', async (_, Trigger) => {
  const pressedInRenders: number[] = [];
  function App() {
    const [renderCount, rerender] = React.useReducer((n: number) => n + 1, 0);
    return (
      <Trigger
        onPress={() => {
          pressedInRenders.push(renderCount);
          rerender();
        }}
      />
    );
  }

  await render(<App />);
  for (let i = 0; i < 3; i++) {
    await fireEvent.press(screen.getByTestId('trigger'));
  }

  expect(pressedInRenders).toEqual([0, 1, 2]);
});
