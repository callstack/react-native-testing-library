# Fire Event API

> **Default** in v14. The modern event system is recommended. [How to switch](./event-systems.md#how-to-enable-the-modern-event-system). If your test file or Jest setup sets `eventSystem: 'modern'` with `configure()`, use the [modern version](./fire-event-modern.md).

## `fireEvent`

> [!NOTE]
> For common events like `press` or `type`, use the [User Event API](./user-event.md). It simulates events more realistically by emitting a sequence of events with proper event objects that mimic React Native runtime behavior.
>
> Use Fire Event for cases not supported by User Event and for triggering event handlers on composite components.

```ts
function fireEvent(instance: TestInstance, eventType: string, ...data: unknown[]): Promise<unknown>;
```

The `fireEvent` API triggers event handlers on both host and composite components. It traverses the component tree bottom-up from the passed element to find an enabled event handler named `onXxx` where `xxx` is the event name.

Some events are direct in React Native: they are delivered only to the host element that emitted them. `fireEvent` still bubbles them for backward compatibility, but logs a warning when they bubble from a nested element to the handler of an ancestor that emits them, e.g. `scroll` from `ScrollView` content to the `ScrollView`. They will stop bubbling in the next major version, so fire them on the element that has the handler. These events are:

- `layout`, `accessibilityAction`, `accessibilityTap`, `magicTap` and `accessibilityEscape` on all elements
- `textLayout` on `Text`
- `scroll`, `selectionChange` and `contentSizeChange` on `TextInput`
- `loadStart`, `progress`, `partialLoad`, `load`, `error` and `loadEnd` on `Image`
- `scroll`, `scrollBeginDrag`, `scrollEndDrag`, `momentumScrollBegin`, `momentumScrollEnd`, `scrollToTop`, `refresh` and `contentSizeChange` on `ScrollView`
- `requestClose`, `show`, `dismiss` and `orientationChange` on `Modal`

Events with these names bubble without a warning to other handlers, such as an `onLoad` prop of your own composite component.

Unlike User Event, `fireEvent(instance, eventType, ...data)` doesn't create an event object. It passes the `data` arguments to the handler as they are, so build the event object yourself when the handler needs one. Convenience helpers such as `fireEvent.press` and `fireEvent.scroll` are different: they create a default event object and accept one optional object to merge into it.

This function uses async `act` internally to execute all pending React updates during event handling. It resolves to the handler's return value.

```jsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { TextInput } from 'react-native';

test('fire changeText event', async () => {
  const onChangeText = jest.fn();
  await render(<TextInput placeholder="Enter details" onChangeText={onChangeText} />);

  await fireEvent(screen.getByPlaceholderText('Enter details'), 'changeText', 'ab');
  expect(onChangeText).toHaveBeenCalledWith('ab');
});
```

> [!NOTE]
> `fireEvent` performs checks that should prevent events firing on disabled elements.

For events without a convenience helper, pass the event type:

```jsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TextInput, View } from 'react-native';

const onBlurMock = jest.fn();

await render(
  <View>
    <TextInput placeholder="my placeholder" onBlur={onBlurMock} />
  </View>,
);

// `'onBlur'` works too, but prefer the event type without the `on` prefix.
await fireEvent(screen.getByPlaceholderText('my placeholder'), 'blur');
```

`fireEvent` has convenience helpers for common events: `press`, `changeText`, `scroll` and `layout`.

### `fireEvent.press`

> [!NOTE]
> Use the User Event [`press()`](./user-event.md#press) helper instead. It simulates the whole press interaction, including `pressIn` and `pressOut`.

```tsx
fireEvent.press: (
  instance: TestInstance,
  eventProps?: Record<string, unknown>,
) => Promise<void>
```

Builds a press event object, merges `eventProps` into it, and invokes the `press` handler on the element or nearest eligible parent.

```jsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { View, Text, TouchableOpacity } from 'react-native';

const onPressMock = jest.fn();
const eventData = {
  nativeEvent: {
    pageX: 20,
    pageY: 30,
  },
};

await render(
  <View>
    <TouchableOpacity onPress={onPressMock}>
      <Text>Press me</Text>
    </TouchableOpacity>
  </View>,
);

await fireEvent.press(screen.getByText('Press me'), eventData);
expect(onPressMock.mock.calls[0][0]).toMatchObject(eventData);
```

### `fireEvent.changeText`

> [!NOTE]
> Use the User Event [`type()`](./user-event.md#type) helper instead. It simulates text change interactions more realistically, including key-by-key typing, element focus, and other editing events.

```tsx
fireEvent.changeText: (
  instance: TestInstance,
  text: string,
) => Promise<void>
```

Invokes the `changeText` handler (`onChangeText`) of the element or the nearest parent that has one.

```jsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { View, TextInput } from 'react-native';

const onChangeTextMock = jest.fn();
const CHANGE_TEXT = 'content';

await render(
  <View>
    <TextInput placeholder="Enter data" onChangeText={onChangeTextMock} />
  </View>,
);

await fireEvent.changeText(screen.getByPlaceholderText('Enter data'), CHANGE_TEXT);
```

### `fireEvent.scroll`

> [!NOTE]
> Prefer [`user.scrollTo`](./user-event.md#scrollto) over `fireEvent.scroll` for `ScrollView`, `FlatList`, and `SectionList` components. User Event simulates events more realistically based on React Native runtime behavior.

```tsx
fireEvent.scroll: (
  instance: TestInstance,
  eventProps?: Record<string, unknown>,
) => Promise<void>
```

Builds a scroll event object, merges `eventProps` into it, and invokes the `scroll` handler on the element or nearest eligible parent.

The scroll event will include the layout size from the most recent [`fireEvent.layout()`](#fireeventlayout) call on the same `ScrollView` as its `layoutMeasurement`, unless you pass one in `eventProps`.

#### On a `ScrollView`

```jsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { ScrollView, Text } from 'react-native';

const onScrollMock = jest.fn();
const eventData = {
  nativeEvent: {
    contentOffset: {
      y: 200,
    },
  },
};

await render(
  <ScrollView testID="scroll-view" onScroll={onScrollMock}>
    <Text>Content</Text>
  </ScrollView>,
);

await fireEvent.scroll(screen.getByTestId('scroll-view'), eventData);
```

### `fireEvent.layout`

_Added in v14.1.0_

```tsx
fireEvent.layout: (
  instance: TestInstance,
  layout?: Partial<{ x: number; y: number; width: number; height: number }>,
) => Promise<void>
```

Builds a layout event carrying the given `layout` rectangle and invokes the `onLayout` handler of the given element. Use it to simulate the layout engine measuring an element, e.g. to test components that adapt to a measured size.

Layout events fired with this helper do not bubble: React Native delivers them only to the measured element, so only that element's own `onLayout` prop is called, not handlers on its parent elements or composite components. This is the intended behavior. `fireEvent(element, 'layout')` still bubbles for backward compatibility, with a deprecation warning, and will stop bubbling like `fireEvent.layout()` in the next major version.

The `layout` values are merged onto a zeroed rectangle (`{ x: 0, y: 0, width: 0, height: 0 }`), so pass only the fields your component reads.

The element's layout size is remembered, so later [scroll events](#fireeventscroll) and [`userEvent.scrollTo()`](./user-event.md#scrollto) calls on the same `ScrollView` use it as their `layoutMeasurement`.

```jsx
import { render, screen, fireEvent } from '@testing-library/react-native';
import { View } from 'react-native';

const onLayoutMock = jest.fn();

await render(<View testID="box" onLayout={onLayoutMock} />);

await fireEvent.layout(screen.getByTestId('box'), { width: 320, height: 80 });
```

## `UNSAFE_invokeHandler`

_Added in v14.3.0_

```ts
function UNSAFE_invokeHandler(
  instance: TestInstance,
  handlerName: string,
  ...args: unknown[]
): Promise<unknown>;
```

Calls the handler prop named `handlerName` with the given arguments, inside async `act`, and resolves to the handler's return value. It works the same in both event systems. Use it as an escape hatch for callbacks that no event reaches in a test, for example:

- callbacks that components call from JavaScript with custom arguments, like `onContentSizeChange(width, height)` of `ScrollView` and `FlatList`,
- props of your own composite components, like `onInputChange(value)` of a date picker,
- `onHoverIn` and `onHoverOut` of `Pressable`, which React Native doesn't call on iOS and Android by default, but which you might want to test for React Native Web.

> [!WARNING]
> This API doesn't simulate anything a device does. It doesn't check whether the element is disabled, blocked by `pointerEvents` or non-editable, so a test can pass for behavior that can't happen on a device. Use [User Event](./user-event.md) or [`fireEvent`](#fireevent) when they support your case.

`handlerName` is the exact prop name, e.g. `onContentSizeChange`, not `contentSizeChange`. Any function prop can be called, not only `on*` handlers. The prop is looked up on the given element first, then on the composite components that render it, nearest first, up to the next host element. Handlers of parent host elements are never called. If no function prop with that name is found, or the element is unmounted, it throws.

```jsx
import { render, screen, UNSAFE_invokeHandler } from '@testing-library/react-native';
import { FlatList, Text } from 'react-native';

const onContentSizeChangeMock = jest.fn();

await render(
  <FlatList
    testID="list"
    data={['a', 'b']}
    renderItem={({ item }) => <Text>{item}</Text>}
    onContentSizeChange={onContentSizeChangeMock}
  />,
);

// `FlatList` calls `onContentSizeChange` from JavaScript, so no event reaches it.
await UNSAFE_invokeHandler(screen.getByTestId('list'), 'onContentSizeChange', 320, 1200);
expect(onContentSizeChangeMock).toHaveBeenCalledWith(320, 1200);
```
