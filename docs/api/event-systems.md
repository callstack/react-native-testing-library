# Event Systems

RNTL has two APIs that trigger events, `userEvent` and `fireEvent`, and two event systems that define how these APIs work.

## Which API to use

- **`userEvent`**: for what a user does, like a press, typing or scrolling. Start here.
- **`fireEvent`**: for a single event that `userEvent` doesn't cover, like `layout` or `focus`.
- **`UNSAFE_invokeHandler`**: for callbacks that no event reaches, like `onContentSizeChange` of a `FlatList`.

## Which event system to use

- **Modern** (recommended, added in v14.3.0): events work as in React Native. Tests are less likely to pass for behavior that can't happen in the app, and presses don't wait for timers. We plan to make it the default in the next major release.
- **Legacy** (default in v14): the simplified system RNTL has used from the beginning.

For a new project, [enable the modern one](#how-to-enable-the-modern-event-system). For existing tests, follow the [migration guide](../guides/modern-events-migration.md).

To see which one a test uses, look for the `eventSystem` option of `configure()` in the test file, then in the Jest setup files. The value in the test file wins. If neither sets it, the test uses the legacy one.

`userEvent` and `fireEvent` have a reference page per event system. `UNSAFE_invokeHandler` works the same in both:

| API                    | Legacy                                               | Modern                                        |
| ---------------------- | ---------------------------------------------------- | --------------------------------------------- |
| `userEvent`            | [User Event](./user-event.md)                        | [User Event (modern)](./user-event-modern.md) |
| `fireEvent`            | [Fire Event](./fire-event.md)                        | [Fire Event (modern)](./fire-event-modern.md) |
| `UNSAFE_invokeHandler` | [`UNSAFE_invokeHandler`](./unsafe-invoke-handler.md) | Same page                                     |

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

See the [`eventSystem` option](./configuration.md#eventsystem-option) for details.

## How to migrate existing tests

Tests that use `userEvent` mostly keep working, but some `fireEvent` calls need changes. [Migrate to Modern Events](../guides/modern-events-migration.md) shows each change with before and after examples, and how to migrate one test file at a time.

## How modern events work

These rules apply to both `fireEvent` and `userEvent` in the modern event system.

### `SyntheticEvent`

Handlers of native events and press callbacks get a `SyntheticEvent`, shaped like the one React Native creates (simplified). The exception is [`userEvent.type()`](./user-event-modern.md#sequence-of-events-2), which passes a simpler object to `onPressIn` and `onPressOut`.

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

See [Bubbling and direct events](#bubbling-and-direct-events) for the full lists.

The path holds only host elements, so props of composite components, like your own `onInputChange`, are never called. Use [`UNSAFE_invokeHandler`](./unsafe-invoke-handler.md) for those. All handlers of one dispatch run in a single `act` call.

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

## Reference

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

- [User Event (modern)](./user-event-modern.md)
- [Fire Event (modern)](./fire-event-modern.md)
- [Migrate to Modern Events](../guides/modern-events-migration.md)
