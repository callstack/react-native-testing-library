# Event Systems

The event system decides which handlers `fireEvent` and `userEvent` call, and what those handlers receive. RNTL has two event systems, selected with the [`eventSystem`](./configuration.md#eventsystem-option) option:

- **Legacy** (`'legacy'`, default in v14): the simplified system RNTL has used from the beginning. `fireEvent` calls the first matching handler prop it finds, with the arguments you pass.
- **Modern** (`'modern'`, recommended, added in v14.3.0): simulates React Native's event dispatch, with [bubbling and direct events](#event-types) and `SyntheticEvent` objects. See [How modern events work](#how-modern-events-work). We plan to make it the default in the next major release.

With the modern one, tests are less likely to pass for behavior that can't happen in the app, and presses don't wait for timers.

Each API has a reference page per event system:

| API                    | Legacy                                                | Modern                                                |
| ---------------------- | ----------------------------------------------------- | ----------------------------------------------------- |
| `fireEvent`            | [Fire Event](./fire-event.md)                         | [Fire Event (modern)](./fire-event-modern.md)         |
| `userEvent`            | [User Event](./user-event.md)                         | [User Event (modern)](./user-event-modern.md)         |
| `UNSAFE_invokeHandler` | [Same in both](./fire-event.md#unsafe-invoke-handler) | [Same in both](./fire-event.md#unsafe-invoke-handler) |

## Key differences

|                               | Legacy                                                                              | Modern                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Event dispatch                | Calls the first handler found, walking up from the target                           | Bubbling and direct events, as in React Native                              |
| Event object                  | What you pass, as any number of arguments                                           | One `SyntheticEvent`, with your payload in `nativeEvent`                    |
| Handlers called               | Props of host and composite components                                              | Props of host elements, and press callbacks of `Pressable` and `Touchable*` |
| Event type names              | With or without the `on` prefix                                                     | Without the `on` prefix; unknown types need `dispatch`                      |
| Events a device wouldn't emit | Some are blocked: `pointerEvents`, disabled, non-editable                           | Dropped as on a device, also for `display: 'none'` and a disabled `Switch`  |
| `fireEvent` result            | The handler's return value                                                          | `undefined`                                                                 |
| `press()` and `longPress()`   | Wait for the timers of Pressability, React Native's press handling (130 ms, 500 ms) | Call the press callbacks directly, without waiting                          |

## How to enable the modern event system

Add this to your Jest setup file:

```ts title=jest-setup.ts
// Type-checks `fireEvent` arguments for the modern event system.
import '@testing-library/react-native/modern-types';

import { configure } from '@testing-library/react-native';

// Switches `fireEvent` and `userEvent` to the modern event system.
configure({ eventSystem: 'modern' });
```

Make sure your `tsconfig.json` includes the setup file. If it doesn't, TypeScript won't see the import, and you won't get the stricter checks.

To migrate one test file at a time, call `configure({ eventSystem: 'modern' })` at the top of each migrated file instead. Add the `modern-types` import once all files are migrated, because it changes the types for the whole project.

## Migration checklist

Turn on [`eventDiagnostics`](./configuration.md#eventdiagnostics-option) while migrating. Most broken calls throw an error that names the fix. `eventDiagnostics` finds the others, which call no handler and don't throw.

### 1. Drop the `on` prefix

The prefix still works, with a deprecation warning.

```ts
// Before
await fireEvent(input, 'onFocus');
// After
await fireEvent(input, 'focus');
```

### 2. Pass payloads in `nativeEvent`

Modern `fireEvent` takes at most one event object, with only `nativeEvent`, `timeStamp` and `dispatch` keys. Other keys and extra arguments throw.

```ts
// Before
await fireEvent.press(button, { pageX: 20 });
await fireEvent.press(button, { nativeEvent: {}, target: button, currentTarget: button });
// After
await fireEvent.press(button, { nativeEvent: { pageX: 20 } });
await fireEvent.press(button); // The event sets `target` and `currentTarget`.
```

### 3. Use `UNSAFE_invokeHandler` for composite props and JavaScript callbacks

Modern `fireEvent` calls only props of host elements. It throws for event types React Native doesn't dispatch natively, like `changeText` or your own prop names. Call those props with [`UNSAFE_invokeHandler`](./fire-event.md#unsafe-invoke-handler), or use [`fireEvent.changeText()`](./fire-event-modern.md#change-text) for a host `TextInput`.

```ts
// Before
await fireEvent(list, 'contentSizeChange', 320, 1200);
await fireEvent(datePicker, 'onInputChange', '2024-01-01');
await fireEvent(input, 'changeText', 'Hello');
// After: import `UNSAFE_invokeHandler` from '@testing-library/react-native'
await UNSAFE_invokeHandler(list, 'onContentSizeChange', 320, 1200);
await UNSAFE_invokeHandler(datePicker, 'onInputChange', '2024-01-01');
await fireEvent.changeText(input, 'Hello');
```

### 4. Pass `dispatch` for third-party native events

Event types React Native doesn't know throw without `dispatch`. Match the component's handler prop type: `'direct'` for `DirectEventHandler`, `'bubbling'` for `BubblingEventHandler`. See [Custom events](./fire-event-modern.md#custom-events).

```ts
// Before
await fireEvent(pager, 'pageSelected', { nativeEvent: { position: 1 } });
// After
await fireEvent(pager, 'pageSelected', { nativeEvent: { position: 1 }, dispatch: 'direct' });
```

### 5. Don't rely on the `fireEvent` result

Modern `fireEvent` resolves to `undefined`. Assert on rendered output or mocks instead. `UNSAFE_invokeHandler` still resolves to the handler's return value.

### 6. Review press timing

Modern `userEvent.press()` and `longPress()` don't wait 130 ms and 500 ms for Pressability's timers. `longPress()` always calls `onLongPress`, `delayLongPress` is ignored, and `duration` only sets how long the touch lasts. Remove `duration` values that only matched `delayLongPress`, and fake-timer steps that only waited for a press.

```ts
// Before
await user.longPress(button, { duration: 1000 }); // `delayLongPress={1000}`
// After
await user.longPress(button);
```

### 7. Fire direct events on the element that has the handler

Direct events, such as `scroll`, `layout` and `selectionChange`, no longer reach handlers of ancestors.

```ts
// Before: `onScroll` is on the `ScrollView` around the text
await fireEvent.scroll(screen.getByText('Item 1'), { nativeEvent });
// After
await fireEvent.scroll(screen.getByTestId('scroll-view'), { nativeEvent });
```

### 8. Fix events a device wouldn't emit

Modern `fireEvent` drops more events that a device wouldn't emit from the element, e.g. `change` on a disabled `Switch`. Both `fireEvent` and `userEvent` drop a press inside a `display: 'none'` view. A test that relied on such an event now calls no handler, and `eventDiagnostics` names the reason. See [Device checks](./fire-event-modern.md#device-checks).

If the test checks that the element ignores the event, assert that. Otherwise, render the element in a state that can receive the event.

```tsx
await render(<Switch testID="switch" disabled onChange={onChange} />);
await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });

// Before
expect(onChange).toHaveBeenCalled();
// After
expect(onChange).not.toHaveBeenCalled();
```

### 9. Check handlers of ancestors

Bubbling events now also reach ancestors, so check tests that assert a handler is not called.

Press callbacks don't bubble. A press goes to the [touch responder](./fire-event-modern.md#press-events), the element that handles the touch on a device. For example, a `TextInput` inside a `Pressable` keeps the press, so the `Pressable`'s `onPress` isn't called.

## How modern events work

These rules apply to both `fireEvent` and `userEvent` in the modern event system.

### `SyntheticEvent`

Handlers of native events and press callbacks get a `SyntheticEvent`, shaped like the one React Native creates (simplified):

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

After the dispatch, `currentTarget` is `null` and `eventPhase` is `0`. [Press events](./fire-event-modern.md#press-events) have the `type` `'responderGrant'` or `'responderRelease'`.

### Dispatch

A native event is dispatched as React Native does for its type:

- **Bubbling events**: capture phase from the root down to the target (`on*Capture` props), then bubble phase from the target up to the root (`on*` props). Every handler on the path runs until one calls `event.stopPropagation()`.
- **Direct events**: only the target's `on*` prop. No capture phase, no ancestors.

The path holds only host elements, so props of composite components, like your own `onInputChange`, are never called. Use [`UNSAFE_invokeHandler`](./fire-event.md#unsafe-invoke-handler) for those. All handlers of one dispatch run in a single `act` call.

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

`press` is not in the tables, because `fireEvent` handles it as a [press event](./fire-event-modern.md#press-events) unless you pass `dispatch`.

## Next

- [Fire Event (modern)](./fire-event-modern.md)
- [User Event (modern)](./user-event-modern.md)
- [`eventDiagnostics` option](./configuration.md#eventdiagnostics-option)
