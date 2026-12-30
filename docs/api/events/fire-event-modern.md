> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# Fire Event API (modern)

> **Recommended**, but not yet the default. [Enable it](/react-native-testing-library/docs/api/events/event-systems.md#enable) in your Jest setup. See the [legacy version](/react-native-testing-library/docs/api/events/fire-event.md).



_Added in v14.3.0_

:::note Coming from legacy?
See [Migrate to Modern Events](/react-native-testing-library/docs/start/modern-events-migration.md).
:::

`fireEvent` fires one React Native event on an element and calls the handlers a device would call.

Prefer [User Event](/react-native-testing-library/docs/api/events/user-event-modern.md) for presses, typing and scrolling, as it runs the full sequence of events of an interaction. Use `fireEvent` for a single event that User Event doesn't cover, e.g. `focus`, `layout` or an event of a third-party native component.

## `fireEvent` \{#fire-event}

```ts
function fireEvent(instance: TestInstance, eventType: string, event?: FireEventData): Promise<void>;

type FireEventData = {
  nativeEvent?: Record<string, unknown>;
  timeStamp?: number;
  dispatch?: 'direct' | 'bubbling';
};
```

- `instance`: the element to fire the event on.
- `eventType`: the React Native event name, without the `on` prefix, e.g. `'focus'`. See [Event types](#event-type).
- `event`: the data for the event, usually only `nativeEvent`. See [Event data](#event-data).

```tsx
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('fires focus', async () => {
  const onFocus = jest.fn();
  await render(<TextInput placeholder="Email" onFocus={onFocus} />);

  await fireEvent(screen.getByPlaceholderText('Email'), 'focus');

  expect(onFocus).toHaveBeenCalledWith(expect.objectContaining({ type: 'focus', nativeEvent: {} }));
});
```

Handlers receive a [`SyntheticEvent`](/react-native-testing-library/docs/api/events/event-systems.md#synthetic-event). Bubbling events, like `focus`, also reach ancestors; direct events, like `layout`, reach only the element. See [Dispatch](/react-native-testing-library/docs/api/events/event-systems.md#dispatch).

`fireEvent` runs inside async `act`, so state updates are rendered when the promise resolves. It resolves to `undefined`.

### `fireEvent.press` \{#press}

```ts
fireEvent.press: (instance: TestInstance, event?: FireEventData) => Promise<void>;
```

Calls `onPress` of the element that would handle the touch on a device, e.g. the `Pressable` around a `Text`. See [Press events](#press-events). It doesn't call `onPressIn`, `onPressOut` or `onLongPress`.

```tsx
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('presses the button', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <Text>Press me</Text>
    </Pressable>,
  );

  await fireEvent.press(screen.getByText('Press me'), { nativeEvent: { pageX: 20, pageY: 30 } });

  expect(onPress).toHaveBeenCalledWith(
    expect.objectContaining({ nativeEvent: expect.objectContaining({ pageX: 20, pageY: 30 }) }),
  );
});
```

:::note
Prefer the User Event [`press()`](/react-native-testing-library/docs/api/events/user-event-modern.md#press) helper. It calls `onPressIn`, `onPressOut` and `onPress` in order, as a tap does.
:::

### `fireEvent.changeText` \{#change-text}

```ts
fireEvent.changeText: (instance: TestInstance, text: string) => Promise<void>;
```

Changes the text of a host `TextInput` and calls its `onChange` and `onChangeText`. A non-editable `TextInput` (`editable={false}` or `readOnly`) keeps its value and gets no events.

`fireEvent(input, 'change', { nativeEvent: { text } })` also calls both, but `onChange` gets only the `nativeEvent` you pass.

```tsx
import { TextInput } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('changes the text', async () => {
  const onChangeText = jest.fn();
  await render(<TextInput placeholder="Name" onChangeText={onChangeText} />);

  await fireEvent.changeText(screen.getByPlaceholderText('Name'), 'Alice');

  expect(onChangeText).toHaveBeenCalledWith('Alice');
  expect(screen.getByPlaceholderText('Name')).toHaveDisplayValue('Alice');
});
```

:::note
Prefer the User Event [`type()`](/react-native-testing-library/docs/api/events/user-event-modern.md#type) helper. It focuses the input, types key by key and fires the other editing events.
:::

:::details What happens on a text change

1. Saves `text` as the value of an uncontrolled `TextInput`, so `toHaveDisplayValue()` sees it.
2. Fires a bubbling `change` event with `nativeEvent` `{ text, target: 0, eventCount: 0, selection: { start: text.length, end: text.length } }`.
3. Calls the input's own `onChangeText(text)` right after its own `onChange`, before the `onChange` of its ancestors. Ancestors never get `onChangeText`.

`onChangeText` isn't called when a capture handler stops propagation before the input, or when the input's `onChange` throws.

Throws when `instance` isn't a host `TextInput` or `text` isn't a string.

:::

### `fireEvent.scroll` \{#scroll}

```ts
fireEvent.scroll: (instance: TestInstance, event?: FireEventData) => Promise<void>;
```

Fires a `scroll` event with a realistic [default payload](#default-payloads). `scroll` is a direct event, so fire it on the element that has the `onScroll` handler.

```tsx
import { ScrollView, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('scrolls the list', async () => {
  const onScroll = jest.fn();
  await render(
    <ScrollView testID="scroll-view" onScroll={onScroll}>
      <Text>Content</Text>
    </ScrollView>,
  );

  await fireEvent.scroll(screen.getByTestId('scroll-view'), {
    nativeEvent: { contentOffset: { y: 200 } },
  });

  expect(onScroll.mock.calls[0][0].nativeEvent.contentOffset).toEqual({ x: 0, y: 200 });
});
```

:::note
Prefer the User Event [`scrollTo()`](/react-native-testing-library/docs/api/events/user-event-modern.md#scroll-to) helper for `ScrollView`, `FlatList` and `SectionList`. It fires the drag and momentum events of a scroll gesture.
:::

### `fireEvent.layout` \{#layout}

```ts
fireEvent.layout: (
  instance: TestInstance,
  layout?: Partial<{ x: number; y: number; width: number; height: number }>,
) => Promise<void>;
```

Fires a `layout` event, for components that adapt to their measured size. `layout` is a direct event, so fire it on the element that has the `onLayout` handler. Fields you don't pass are `0`.

```tsx
import { View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('measures the box', async () => {
  const onLayout = jest.fn();
  await render(<View testID="box" onLayout={onLayout} />);

  await fireEvent.layout(screen.getByTestId('box'), { width: 320, height: 80 });

  expect(onLayout.mock.calls[0][0].nativeEvent.layout).toEqual({
    x: 0,
    y: 0,
    width: 320,
    height: 80,
  });
});
```

For a `ScrollView`, the layout size is saved, so later [scroll events](#scroll) and [`userEvent.scrollTo()`](/react-native-testing-library/docs/api/events/user-event-modern.md#scroll-to) on it use the size as `layoutMeasurement`.

## `UNSAFE_invokeHandler` \{#unsafe-invoke-handler}

For callbacks that no event reaches, use [`UNSAFE_invokeHandler`](/react-native-testing-library/docs/api/events/unsafe-invoke-handler.md). It calls a handler prop directly, with any arguments.

## Details \{#details}

The rules behind the APIs above. Most tests don't need them.

### Event types \{#event-type}

Pass the event type as React Native names it, without the `on` prefix: `'focus'`, not `'onFocus'`. The prefixed form still works but logs a deprecation warning, and will stop working in the next major release.

The event type must be one of:

- A native event type React Native knows. See [Bubbling and direct events](/react-native-testing-library/docs/api/events/event-systems.md#event-types).
- A Pressability event type: `press`, `pressIn`, `pressOut` or `longPress`. See [Press events](#press-events).
- Any other name, with `dispatch` in the event data. See [Custom events](#custom-events).

`changeText` isn't a native event: `TextInput` calls `onChangeText` from JavaScript. Use [`fireEvent.changeText()`](#change-text) or [`userEvent.type()`](/react-native-testing-library/docs/api/events/user-event-modern.md#type) instead.

### Event data \{#event-data}

Handlers always receive a [`SyntheticEvent`](/react-native-testing-library/docs/api/events/event-systems.md#synthetic-event). The event data you pass sets some of its fields:

- `nativeEvent`: becomes `event.nativeEvent`. Defaults to `{}`. Some event types get a [default payload](#default-payloads).
- `timeStamp`: becomes `event.timeStamp`. Defaults to `nativeEvent.timeStamp` or `nativeEvent.timestamp`, then to `performance.now()`. [Press events](#press-events) don't use the `nativeEvent` timestamps.
- `dispatch`: how to dispatch the event. See [Custom events](#custom-events).

:::details Event data validation

`fireEvent` throws when:

- The event data isn't a plain object.
- The event data has other keys. `target`, `currentTarget` and the event methods come from the `SyntheticEvent`. Payload fields like `layout` or `pageX` belong in `nativeEvent`.
- `nativeEvent` isn't a plain object.
- `timeStamp` isn't a finite number.
- `dispatch` isn't `'direct'` or `'bubbling'`.

:::

```tsx
import { View } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('fires layout with a payload', async () => {
  const onLayout = jest.fn();
  await render(<View testID="box" onLayout={onLayout} />);

  await fireEvent(screen.getByTestId('box'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 80 } },
  });

  expect(onLayout.mock.calls[0][0].nativeEvent.layout.width).toBe(320);
});
```

### Default payloads \{#default-payloads}

These event types get the payload a device would send, with the `nativeEvent` you pass deep merged onto it. Nested objects are merged; arrays and other values are replaced.

- Touch events (`touchStart`, `touchMove`, `touchEnd`, `touchCancel`) and [press events](#press-events) get a touch at `0, 0`. The touch has `identifier`, `locationX`, `locationY`, `pageX`, `pageY`, `target` and `timestamp`. `changedTouches` holds it, and `touches` holds it only for `touchStart`, `touchMove`, `pressIn` and `longPress`. Pass `changedTouches` or `touches` to replace them.
- Scroll events (`scroll`, `scrollBeginDrag`, `scrollEndDrag`, `momentumScrollBegin`, `momentumScrollEnd`) get:
  - `contentOffset`: the current scroll position of the `ScrollView`. It starts at `{ x: 0, y: 0 }` and changes with each scroll event that passes a `contentOffset`, and with [`userEvent.scrollTo()`](/react-native-testing-library/docs/api/events/user-event-modern.md#scroll-to).
  - `layoutMeasurement`: the `ScrollView` size from its last [`layout` event](#layout), or `{ width: 0, height: 0 }`.
  - `contentSize` (`{ width: 0, height: 0 }`), `contentInset` (all `0`), `velocity` (`{ x: 0, y: 0 }`), `responderIgnoreScroll: true` and `target: 0`.

Other event types, and any event fired with `dispatch`, get `nativeEvent` exactly as you pass it.

```tsx
import { Pressable } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('fires a tap from touch events', async () => {
  const onTouchStart = jest.fn();
  const onTouchEnd = jest.fn();
  await render(<Pressable testID="button" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} />);
  const button = screen.getByTestId('button');

  await fireEvent(button, 'touchStart', { nativeEvent: { pageX: 100, pageY: 100 } });
  await fireEvent(button, 'touchEnd');

  expect(onTouchStart.mock.calls[0][0].nativeEvent.touches).toHaveLength(1);
  expect(onTouchEnd.mock.calls[0][0].nativeEvent.touches).toEqual([]);
});
```

### Press events \{#press-events}

`Pressable` and `Touchable*` components get `onPress`, `onPressIn`, `onPressOut` and `onLongPress` from React Native's Pressability, not from a native event. For the event types `press`, `pressIn`, `pressOut` and `longPress`, `fireEvent` does what a touch on a device does:

1. **Hit testing**: the touch lands on the element, or on its nearest ancestor when `pointerEvents` blocks it. Nothing is called when `display: 'none'` hides the element.

2. **Touch responder**: one element takes the touch and becomes the responder. First, each element from the root down to the one that was hit is asked with `onStartShouldSetResponderCapture`. The first one that returns `true` takes the touch from its descendants, e.g. a wrapper `View`, or a `PanResponder` with `onStartShouldSetPanResponderCapture`. The Jest preset mocks `ScrollView` without its responder handlers, so it doesn't take the touch to dismiss the keyboard.

   Otherwise, the first element from the one that was hit up to the root that claims the touch becomes the responder:

   - `Pressable` and `Touchable*`, unless disabled. A disabled one declines, so the touch goes on to its ancestors.
   - A `Text` with `onPress` or `onLongPress`, unless disabled. `onPressIn` or `onPressOut` alone don't claim the touch.
   - Any other host element with a press callback prop, e.g. a third-party native component.
   - Any `TextInput`, even without press callbacks and even when not editable.
   - Any element whose own `onStartShouldSetResponder` returns `true`, e.g. a `PanResponder` or a shape of `react-native-svg`. It has no press callback that `fireEvent` can call, so use [`userEvent.press()`](/react-native-testing-library/docs/api/events/user-event-modern.md#press), which calls its responder handlers.

   Each `onStartShouldSetResponderCapture` and `onStartShouldSetResponder` receives a `startShouldSetResponder` event with the touch, as on a device, so it can read `event.nativeEvent` or `event.target`.

3. **Callback**: the responder's callback for the event type is called, e.g. `onPressIn` for `pressIn`. `Pressable` and `Touchable*` callbacks are read from Pressability's `testOnly_pressabilityConfig()`, which exists when `NODE_ENV` is `test`, as Jest sets it. If the responder has no such callback, nothing is called: ancestors don't get it.

The callback receives a responder event with a [default touch payload](#default-payloads) and the `nativeEvent` you pass deep merged onto it. It is a `responderGrant` event for `pressIn` and `longPress`, and a `responderRelease` event for `pressOut` and `press`. `event.target` is the element the touch landed on and `event.currentTarget` is the responder, except in `onLongPress`, where it is `null`.

```tsx
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

test('fires pressIn', async () => {
  const onPressIn = jest.fn();
  await render(
    <Pressable onPressIn={onPressIn}>
      <Text>Submit</Text>
    </Pressable>,
  );

  await fireEvent(screen.getByText('Submit'), 'pressIn');

  expect(onPressIn).toHaveBeenCalledTimes(1);
});
```

### Device checks \{#device-checks}

`fireEvent` doesn't call handlers for events a device wouldn't emit from the element:

- **Touch and pointer events** (`touchStart`, `touchMove`, `touchEnd`, `touchCancel`, `click` and `pointer*` except pointer capture events) go to the element a touch would hit. When `pointerEvents` blocks the element, they go to its nearest ancestor that `pointerEvents` doesn't block, which becomes `event.target`. They are dropped when `pointerEvents` blocks the element and all its ancestors. `disabled` doesn't block them.
- **`display: 'none'`**: touch and pointer events, and [press events](#press-events), are dropped on an element hidden by `display: 'none'` on itself or an ancestor. This also applies to an element that became hidden after you queried it.
- **Text editing events** go to the `TextInput` when fired on it or on a `Text` nested in it. They are `focus`, `blur`, `change`, `changeSync`, `endEditing`, `insertInputSuggestion`, `keyPress`, `keyPressSync` and `submitEditing`. They are dropped when the `TextInput` is not editable (`editable={false}` or `readOnly`). On other elements they go to the element itself.
- **Disabled `Switch`**: `change` is dropped.

Other events, like `layout`, `scroll`, `selectionChange` and `contentSizeChange`, reach the element whatever its `pointerEvents`, `disabled` or `editable` props. Events fired with `dispatch` skip these checks.

With [`eventDiagnostics`](/react-native-testing-library/docs/api/misc/config.md#eventdiagnostics-option) turned on, a dropped event logs a warning that names the reason, e.g. the element that sets `display: 'none'` or `pointerEvents`.

### Custom events \{#custom-events}

Third-party native components render as host elements with all their props in Jest. To fire their native events, pass `dispatch`, matching the type of the component's handler prop:

- `'direct'` for a `DirectEventHandler` prop.
- `'bubbling'` for a `BubblingEventHandler` prop.

The handler props follow the event type: `pageSelected` calls `onPageSelected`, and `onPageSelectedCapture` for `'bubbling'`. Without `dispatch`, an event type React Native doesn't know throws.

```tsx
import PagerView from 'react-native-pager-view'; // or another native component
import { fireEvent, render, screen } from '@testing-library/react-native';

test('fires a third-party native event', async () => {
  const onPageSelected = jest.fn();
  await render(<PagerView testID="pager" onPageSelected={onPageSelected} />);

  await fireEvent(screen.getByTestId('pager'), 'pageSelected', {
    nativeEvent: { position: 1 },
    dispatch: 'direct',
  });

  expect(onPageSelected.mock.calls[0][0].nativeEvent).toEqual({ position: 1 });
});
```

Events with `dispatch` skip the [device checks](#device-checks) and get no [default payload](#default-payloads).

Some components declare their own event under a name React Native already uses. Pass `dispatch` for those too. For example, a native map may declare `onPress` as a `BubblingEventHandler`:

```ts
await fireEvent(map, 'press', { nativeEvent, dispatch: 'bubbling' });
```

Fired this way, `press` is a native event and skips the [Press events](#press-events) handling.

### Errors and ignored events \{#errors}

`fireEvent` throws when:

- `instance` is `null` or `undefined`, e.g. from a `queryBy*` query that found nothing.
- More than one argument follows `eventType`.
- React Native doesn't know `eventType` and `event` has no `dispatch`. See [Custom events](#custom-events).
- `event` is invalid. See [Event data](#event-data).
- A handler throws. All handlers on the dispatch path still run and their state updates are rendered, then the first error is rethrown.

`fireEvent` calls no handler, without throwing, when:

- The element is unmounted.
- A device wouldn't emit the event from the element. See [Device checks](#device-checks).
- No element on the dispatch path has a handler. Turn on [`eventDiagnostics`](/react-native-testing-library/docs/api/misc/config.md#eventdiagnostics-option) to get a warning for these cases. It doesn't warn when the event updates native state: the text value, or the scroll position or layout size of a `ScrollView`.

### TypeScript \{#typescript}

Import `@testing-library/react-native/modern-types` in your Jest setup file to type-check `fireEvent` arguments for the modern event system. It rejects unknown event types without `dispatch`, more than one event argument, and keys other than `nativeEvent`, `timeStamp` and `dispatch`. See [How to enable the modern event system](/react-native-testing-library/docs/api/events/event-systems.md#enable) for the setup.

## Next

- [User Event (modern)](/react-native-testing-library/docs/api/events/user-event-modern.md)
- [Migrate to Modern Events](/react-native-testing-library/docs/start/modern-events-migration.md)
