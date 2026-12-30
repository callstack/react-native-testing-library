> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# `UNSAFE_invokeHandler`

_Added in v14.3.0_

```ts
function UNSAFE_invokeHandler(
  instance: TestInstance,
  handlerName: string,
  ...args: unknown[]
): Promise<unknown>;
```

Calls the handler prop named `handlerName` with the given arguments, for callbacks that no event reaches. It works the same in both [event systems](/react-native-testing-library/docs/api/events/event-systems.md).

:::warning
This API doesn't simulate anything a device does. It doesn't check whether the element is disabled, blocked by `pointerEvents` or non-editable, so a test can pass for behavior that can't happen on a device. Use [User Event](/react-native-testing-library/docs/api/events/user-event.md) or [`fireEvent`](/react-native-testing-library/docs/api/events/fire-event.md) when they support your case.
:::

```tsx
import { FlatList, Text } from 'react-native';
import { render, screen, UNSAFE_invokeHandler } from '@testing-library/react-native';

test('handles content size changes', async () => {
  const onContentSizeChange = jest.fn();
  await render(
    <FlatList
      testID="list"
      data={['a', 'b']}
      renderItem={({ item }) => <Text>{item}</Text>}
      onContentSizeChange={onContentSizeChange}
    />,
  );

  // `FlatList` calls `onContentSizeChange` from JavaScript, so no event reaches it.
  await UNSAFE_invokeHandler(screen.getByTestId('list'), 'onContentSizeChange', 320, 1200);

  expect(onContentSizeChange).toHaveBeenCalledWith(320, 1200);
});
```

## When to use it \{#when-to-use}

Use it as an escape hatch, for example for:

- callbacks that components call from JavaScript with custom arguments, like `onContentSizeChange(width, height)` of `ScrollView` and `FlatList`,
- props of your own composite components, like `onInputChange(value)` of a date picker,
- `onHoverIn` and `onHoverOut` of `Pressable`, which React Native doesn't call on iOS and Android by default, but which you might want to test for React Native Web.

## How it finds the handler \{#handler-lookup}

`handlerName` is the exact prop name, e.g. `onContentSizeChange`, not `contentSizeChange`. Any function prop can be called, not only `on*` handlers.

The prop is looked up on the given element first, then on the composite components that render it, nearest first, up to the next host element. Handlers of parent host elements are never called.

If no function prop with that name is found, or the element is unmounted, it throws.

## Result \{#result}

The handler runs inside async `act`, so its state updates are rendered before the promise resolves. The promise resolves to the handler's return value.
