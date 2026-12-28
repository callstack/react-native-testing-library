# Fire Event API (modern)

> **Recommended**, but not yet the default. [Enable it](./event-systems.md#enable) in your Jest setup. See the [legacy version](./fire-event.md).

_Added in v14.3.0_

> [!NOTE] Coming from legacy?
> See the [migration checklist](./event-systems.md#migration-checklist).

`fireEvent` fires one React Native event on a host element and calls the handlers a device would call.

## When to use `fireEvent`

Prefer [User Event](./user-event-modern.md) for interactions it supports: `press()`, `longPress()`, `type()`, `clear()`, `paste()`, `scrollTo()`, `pullToRefresh()` and `accessibilityAction()`. Each runs the full sequence of events the interaction produces on a device.

Use `fireEvent` to fire a single event that User Event doesn't cover, e.g. `focus`, `layout`, `touchStart` or a third-party component's native event. Use [`UNSAFE_invokeHandler`](#unsafe-invoke-handler) for callbacks that no event reaches.

## `fireEvent`

```ts
function fireEvent(instance: TestInstance, eventType: string, event?: FireEventData): Promise<void>;

type FireEventData = {
  nativeEvent?: Record<string, unknown>;
  timeStamp?: number;
  dispatch?: 'direct' | 'bubbling';
};
```

`fireEvent` creates a [`SyntheticEvent`](#event-object) from `event` and [dispatches](#dispatch) it to host element handlers. It runs inside async `act`, so state updates from handlers are rendered when the promise resolves. It resolves to `undefined`.

- `instance`: the element the event starts from, e.g. from a `screen` query.
- `eventType`: the React Native event name, without the `on` prefix, e.g. `'focus'`. See [Event type](#event-type).
- `event`: optional. See [Event object](#event-object).

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TextInput } from 'react-native';

test('fires focus', async () => {
  const onFocus = jest.fn();
  await render(<TextInput placeholder="Email" onFocus={onFocus} />);

  await fireEvent(screen.getByPlaceholderText('Email'), 'focus');

  expect(onFocus).toHaveBeenCalledWith(expect.objectContaining({ type: 'focus', nativeEvent: {} }));
});
```

### Errors and ignored events

`fireEvent` throws when:

- `instance` is `null` or `undefined`, e.g. from a `queryBy*` query that found nothing.
- More than one argument follows `eventType`.
- React Native doesn't know `eventType` and `event` has no `dispatch`. See [Custom events](#custom-events).
- `event` is invalid. See [Event object](#event-object).
- A handler throws. All handlers on the dispatch path still run and their state updates are rendered, then the first error is rethrown.

`fireEvent` calls no handler, without throwing, when:

- The element is unmounted.
- A device wouldn't emit the event from the element. See [Device checks](#device-checks).
- No element on the dispatch path has a handler. Turn on [`eventDiagnostics`](./configuration.md#eventdiagnostics-option) to get a warning for these cases. It doesn't warn when the event updates native state: the text value, scroll position or layout size.

### Event type

Pass the event type as React Native names it, without the `on` prefix: `'focus'`, not `'onFocus'`. The prefixed form still works but logs a deprecation warning, and will stop working in the next major release.

The event type must be one of:

- A native event type React Native knows. See [Bubbling and direct events](#event-types).
- A Pressability event type: `press`, `pressIn`, `pressOut` or `longPress`. See [Press events](#press-events).
- Any other name, with `dispatch` in the event object. See [Custom events](#custom-events).

`changeText` isn't a native event: `TextInput` calls `onChangeText` from JavaScript. Use [`fireEvent.changeText()`](#change-text) or [`userEvent.type()`](./user-event-modern.md#type) instead.

### Event object

Handlers always receive a `SyntheticEvent`, shaped like the one React Native creates. Its fields come from the event object you pass:

- `nativeEvent`: becomes `event.nativeEvent`. Defaults to `{}`. Some event types get a [default payload](#default-payloads).
- `timeStamp`: becomes `event.timeStamp`. Defaults to `nativeEvent.timeStamp` or `nativeEvent.timestamp`, then to `performance.now()`. [Press events](#press-events) don't use the `nativeEvent` timestamps.
- `dispatch`: how to dispatch the event. See [Custom events](#custom-events).

**Event object validation**

The event object throws when:

- It isn't a plain object.
- It has other keys. `target`, `currentTarget` and the event methods come from the `SyntheticEvent`. Payload fields like `layout` or `pageX` belong in `nativeEvent`.
- `nativeEvent` isn't a plain object.
- `timeStamp` isn't a finite number.
- `dispatch` isn't `'direct'` or `'bubbling'`.

The handler gets a `SyntheticEvent` of this shape (simplified):

```ts
type SyntheticEvent = {
  type: string; // Lowercase, e.g. 'pointerdown'
  nativeEvent: Record<string, unknown>; // Includes any default payload
  timeStamp: number;

  target: TestInstance; // Host element the event was dispatched to
  currentTarget: TestInstance | null; // Element whose handler runs
  eventPhase: 0 | 1 | 2 | 3; // None, capturing, at target, bubbling

  bubbles: boolean;
  cancelable: boolean;
  defaultPrevented: boolean;
  isTrusted: boolean;

  stopPropagation(): void;
  stopImmediatePropagation(): void;
  preventDefault(): void;
  isPropagationStopped(): boolean;
  isDefaultPrevented(): boolean;
  composedPath(): TestInstance[];
  persist(): void; // Does nothing
};
```

After the dispatch, `currentTarget` is `null` and `eventPhase` is `0`. [Press events](#press-events) have the `type` `'responderGrant'` or `'responderRelease'`.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

test('fires layout with a payload', async () => {
  const onLayout = jest.fn();
  await render(<View testID="box" onLayout={onLayout} />);

  await fireEvent(screen.getByTestId('box'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 320, height: 80 } },
  });

  expect(onLayout.mock.calls[0][0].nativeEvent.layout.width).toBe(320);
});
```

### Default payloads

These event types get the payload a device would send, with the `nativeEvent` you pass deep merged onto it. Nested objects are merged; arrays and other values are replaced.

- Touch events (`touchStart`, `touchMove`, `touchEnd`, `touchCancel`) and [press events](#press-events) get a touch at `0, 0`. The touch has `identifier`, `locationX`, `locationY`, `pageX`, `pageY`, `target` and `timestamp`. `changedTouches` holds it, and `touches` holds it only for `touchStart`, `touchMove`, `pressIn` and `longPress`. Pass `changedTouches` or `touches` to replace them.
- Scroll events (`scroll`, `scrollBeginDrag`, `scrollEndDrag`, `momentumScrollBegin`, `momentumScrollEnd`) get the same payload as [`fireEvent.scroll()`](#scroll).

Other event types, and any event fired with `dispatch`, get `nativeEvent` exactly as you pass it.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable } from 'react-native';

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

### Dispatch

`fireEvent` dispatches the event as React Native does for its type:

- **Bubbling events**: capture phase from the root down to the target (`on*Capture` props), then bubble phase from the target up to the root (`on*` props). Every handler on the path runs until one calls `event.stopPropagation()`.
- **Direct events**: only the target's `on*` prop. No capture phase, no ancestors.

The path holds only host elements, so props of composite components, like your own `onInputChange`, are never called. Use [`UNSAFE_invokeHandler`](#unsafe-invoke-handler) for those. All handlers of one dispatch run in a single `act` call.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

test('runs capture and bubble phases', async () => {
  const calls: string[] = [];
  await render(
    <View
      onPointerDownCapture={() => calls.push('parent capture')}
      onPointerDown={() => calls.push('parent')}
    >
      <View testID="target" onPointerDown={() => calls.push('target')} />
    </View>,
  );

  await fireEvent(screen.getByTestId('target'), 'pointerDown', { nativeEvent: { pointerId: 1 } });

  expect(calls).toEqual(['parent capture', 'target', 'parent']);
});
```

### Bubbling and direct events

React Native defines whether each native event type bubbles or is direct.

These events are **bubbling**:

| Group       | Event types                                                                                                                                                                     |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Touch       | `touchStart`, `touchMove`, `touchEnd`, `touchCancel`                                                                                                                            |
| Pointer     | `pointerDown`, `pointerMove`, `pointerUp`, `pointerCancel`, `pointerOver`, `pointerOut`, `pointerEnter`\*, `pointerLeave`\*, `gotPointerCapture`, `lostPointerCapture`, `click` |
| Focus       | `focus`, `blur`                                                                                                                                                                 |
| Keyboard    | `keyDown`, `keyUp`                                                                                                                                                              |
| `TextInput` | `change`, `keyPress`, `submitEditing`, `endEditing`                                                                                                                             |
| `Switch`    | `change`                                                                                                                                                                        |
| Other       | `select`                                                                                                                                                                        |

\* The capture phase runs in full, but the bubble phase calls only the target.

These events are **direct**:

| Group                 | Event types                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Layout                | `layout`                                                                                                                                         |
| Accessibility         | `accessibilityAction`, `accessibilityTap`, `accessibilityEscape`, `magicTap`                                                                     |
| `ScrollView`          | `scroll`, `scrollBeginDrag`, `scrollEndDrag`, `momentumScrollBegin`, `momentumScrollEnd`, `scrollToTop`                                          |
| `RefreshControl`      | `refresh`                                                                                                                                        |
| `TextInput`           | `selectionChange`, `contentSizeChange`, `scroll`, `changeSync`, `keyPressSync`, `insertInputSuggestion` (React Native 0.90 nightly)              |
| `Text`                | `textLayout`                                                                                                                                     |
| `Image`               | `loadStart`, `progress`, `partialLoad`, `load`, `error`, `loadEnd`                                                                               |
| `Modal`               | `show`, `requestClose`, `dismiss`, `orientationChange`                                                                                           |
| `DrawerLayoutAndroid` | `drawerOpen`, `drawerClose`, `drawerSlide`, `drawerStateChanged`                                                                                 |
| Other                 | `loadingStart`, `loadingFinish`, `loadingError`, `message`, `modeChange`, `safeAreaInsetsChange` (handler `experimental_onSafeAreaInsetsChange`) |

`press` is not in the tables, because `fireEvent` handles it as a [press event](#press-events) unless you pass `dispatch`.

### Custom events

Third-party native components render as host elements with all their props in Jest. To fire their native events, pass `dispatch`, matching the type of the component's handler prop:

- `'direct'` for a `DirectEventHandler` prop.
- `'bubbling'` for a `BubblingEventHandler` prop.

The handler props follow the event type: `pageSelected` calls `onPageSelected`, and `onPageSelectedCapture` for `'bubbling'`. Without `dispatch`, an event type React Native doesn't know throws.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import PagerView from 'react-native-pager-view'; // or another native component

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

### Device checks

`fireEvent` doesn't call handlers for events a device wouldn't emit from the element:

- **Touch and pointer events** (`touchStart`, `touchMove`, `touchEnd`, `touchCancel`, `click` and `pointer*` except pointer capture events) go to the element a touch would hit. When `pointerEvents` blocks the element, they go to its nearest ancestor that `pointerEvents` doesn't block, which becomes `event.target`. They are dropped when `pointerEvents` blocks the element and all its ancestors. `disabled` doesn't block them.
- **`display: 'none'`**: touch and pointer events, and [press events](#press-events), are dropped on an element hidden by `display: 'none'` on itself or an ancestor. This also applies to an element that became hidden after you queried it.
- **Text editing events** go to the `TextInput` when fired on it or on a `Text` nested in it. They are `focus`, `blur`, `change`, `changeSync`, `endEditing`, `insertInputSuggestion`, `keyPress`, `keyPressSync` and `submitEditing`. They are dropped when the `TextInput` is not editable (`editable={false}` or `readOnly`). On other elements they go to the element itself.
- **Disabled `Switch`**: `change` is dropped.

Other events, like `layout`, `scroll`, `selectionChange` and `contentSizeChange`, reach the element whatever its `pointerEvents`, `disabled` or `editable` props. Events fired with `dispatch` skip these checks.

With [`eventDiagnostics`](./configuration.md#eventdiagnostics-option) turned on, a dropped event logs a warning that names the reason, e.g. the element that sets `display: 'none'` or `pointerEvents`.

### Press events

`Pressable` and `Touchable*` components get `onPress`, `onPressIn`, `onPressOut` and `onLongPress` from React Native's Pressability, not from a native event. For the event types `press`, `pressIn`, `pressOut` and `longPress`, `fireEvent` does what a touch on a device does:

1. **Hit testing**: the touch lands on the element, or on its nearest ancestor when `pointerEvents` blocks it. Nothing is called when `display: 'none'` hides the element.
2. **Touch responder**: the first element from there up to the root that claims the touch becomes the responder:
   - `Pressable` and `Touchable*`, unless disabled. A disabled one declines, so the touch goes on to its ancestors.
   - Any other host element with a press callback prop, e.g. `Text` or a third-party native component. A disabled `Text` declines.
   - Any `TextInput`, even without press callbacks and even when not editable.
   - Any element whose own `onStartShouldSetResponder` returns `true`, e.g. a `PanResponder`. It gets no press callback.
3. **Callback**: the responder's callback for the event type is called, e.g. `onPressIn` for `pressIn`. `Pressable` and `Touchable*` callbacks are read from Pressability's `testOnly_pressabilityConfig()`, which exists when `NODE_ENV` is `test`, as Jest sets it. If the responder has no such callback, nothing is called: ancestors don't get it.

The callback receives a responder event with a [default touch payload](#default-payloads) and the `nativeEvent` you pass deep merged onto it. It is a `responderGrant` event for `pressIn` and `longPress`, and a `responderRelease` event for `pressOut` and `press`. `event.target` is the element the touch landed on and `event.currentTarget` is the responder, except in `onLongPress`, where it is `null`.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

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

### TypeScript

Import `@testing-library/react-native/modern-types` in your Jest setup file to type-check `fireEvent` arguments for the modern event system. It rejects unknown event types without `dispatch`, more than one event argument, and keys other than `nativeEvent`, `timeStamp` and `dispatch`. See [How to enable the modern event system](./event-systems.md#enable) for the setup.

## Convenience helpers

`fireEvent` has helpers for common events: `press`, `changeText`, `scroll` and `layout`.

### `fireEvent.press`

> [!NOTE]
> Prefer the User Event [`press()`](./user-event-modern.md#press) helper. It calls `onPressIn`, `onPressOut` and `onPress` in order, as a tap does.

```ts
fireEvent.press: (instance: TestInstance, event?: FireEventData) => Promise<void>;
```

Calls `onPress` of the touch responder, found as described in [Press events](#press-events). It doesn't call `onPressIn`, `onPressOut` or `onLongPress`. It is the same as `fireEvent(instance, 'press', event)`.

With `dispatch`, it fires a native `press` event with `nativeEvent` as you pass it, for native components that declare their own `onPress`. `Pressable` callbacks aren't called then.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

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

### `fireEvent.changeText`

> [!NOTE]
> Prefer the User Event [`type()`](./user-event-modern.md#type) helper. It focuses the input, types key by key and fires the other editing events.

```ts
fireEvent.changeText: (instance: TestInstance, text: string) => Promise<void>;
```

Changes the text of a host `TextInput` as a device does:

1. Saves `text` as the value of an uncontrolled `TextInput`, so `toHaveDisplayValue()` sees it.
2. Fires a bubbling `change` event with `nativeEvent` `{ text, target: 0, eventCount: 0, selection: { start: text.length, end: text.length } }`.
3. Calls the input's own `onChangeText(text)` right after its own `onChange`, before the `onChange` of its ancestors. Ancestors never get `onChangeText`.

`onChangeText` isn't called when a capture handler stops propagation before the input, or when the input's `onChange` throws. A non-editable `TextInput` (`editable={false}` or `readOnly`) gets no events and keeps its value.

Throws when `instance` isn't a host `TextInput` or `text` isn't a string.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { TextInput } from 'react-native';

test('changes the text', async () => {
  const onChangeText = jest.fn();
  await render(<TextInput placeholder="Name" onChangeText={onChangeText} />);

  await fireEvent.changeText(screen.getByPlaceholderText('Name'), 'Alice');

  expect(onChangeText).toHaveBeenCalledWith('Alice');
  expect(screen.getByPlaceholderText('Name')).toHaveDisplayValue('Alice');
});
```

### `fireEvent.scroll`

> [!NOTE]
> Prefer the User Event [`scrollTo()`](./user-event-modern.md#scroll-to) helper for `ScrollView`, `FlatList` and `SectionList`. It fires the drag and momentum events of a scroll gesture.

```ts
fireEvent.scroll: (instance: TestInstance, event?: FireEventData) => Promise<void>;
```

Fires a direct `scroll` event, so only the element's own `onScroll` is called. It is the same as `fireEvent(instance, 'scroll', event)`.

The `nativeEvent` you pass is deep merged onto a default scroll payload:

- `contentOffset`: the current scroll position of the `ScrollView`. It starts at `{ x: 0, y: 0 }` and changes with each scroll event that passes a `contentOffset`, and with [`userEvent.scrollTo()`](./user-event-modern.md#scroll-to).
- `layoutMeasurement`: the `ScrollView` size from its last [`layout` event](#layout), or `{ width: 0, height: 0 }`.
- `contentSize` (`{ width: 0, height: 0 }`), `contentInset` (all `0`), `velocity` (`{ x: 0, y: 0 }`), `responderIgnoreScroll: true` and `target: 0`.

With `dispatch`, `nativeEvent` is passed as you pass it, with no default payload.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView, Text } from 'react-native';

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

### `fireEvent.layout`

```ts
fireEvent.layout: (
  instance: TestInstance,
  layout?: Partial<{ x: number; y: number; width: number; height: number }>,
) => Promise<void>;
```

Fires a direct `layout` event, as the layout engine does when it measures an element, so only the element's own `onLayout` is called. Use it to test components that adapt to their measured size.

The event's `nativeEvent` is `{ layout: { x, y, width, height }, target: 0 }`. Fields you don't pass, or pass as `undefined`, are `0`.

The layout size is saved, so later [scroll events](#scroll) and [`userEvent.scrollTo()`](./user-event-modern.md#scroll-to) on the same `ScrollView` use it as `layoutMeasurement`.

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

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

## `UNSAFE_invokeHandler`

_Added in v14.3.0_

```ts
function UNSAFE_invokeHandler(
  instance: TestInstance,
  handlerName: string,
  ...args: unknown[]
): Promise<unknown>;
```

Calls a handler prop directly, with any arguments, for callbacks that no event reaches. It works the same in both event systems. See [`UNSAFE_invokeHandler`](./fire-event.md#unsafe-invoke-handler) for when to use it, how it finds the prop and when it throws.

```tsx
import { render, screen, UNSAFE_invokeHandler } from '@testing-library/react-native';
import { FlatList, Text } from 'react-native';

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

## Next

- [User Event (modern)](./user-event-modern.md)
- [Migration checklist](./event-systems.md#migration-checklist)
