> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# Migrate to Modern Events

This guide moves existing tests from the legacy to the modern [event system](/react-native-testing-library/docs/api/events/event-systems.md). You need RNTL v14.3.0 or later. If you come from v13, finish the [v14 migration](/react-native-testing-library/docs/start/migration-v14.md) first, so you can tell the failures of the two changes apart.

v15 will remove the legacy system, so migrate your tests while you are on v14.

Most tests that use `userEvent` keep working. The changes are mostly in `fireEvent` calls.

## Before you start \{#start}

Choose how to switch:

- **All tests at once**: [enable the modern event system](/react-native-testing-library/docs/api/events/event-systems.md#enable) in your Jest setup file.
- **One test file at a time**, for a large test suite: call `configure({ eventSystem: 'modern' })` at the top of each file you migrate. Once all files are migrated, move the call to your Jest setup file and add the `modern-types` import there. The import changes the types for the whole project, so don't add it earlier.

Also turn on [`eventDiagnostics`](/react-native-testing-library/docs/api/misc/config.md#eventdiagnostics-option) while you migrate:

```ts
configure({ eventSystem: 'modern', eventDiagnostics: true });
```

Then run your tests and fix the failures with the steps below. Most broken calls throw an error that names the fix, or log an `eventDiagnostics` warning because they call no handler. Some do neither, so check them even when you see no errors or warnings:

- **Handlers that get a different event**: see steps [3](#migrate-event-assertions) and [9](#migrate-scroll).
- **The result of `fireEvent`**, which is now `undefined`: see step [6](#migrate-return-value).
- **`layout` and scroll events fired on a nested `ScrollView`**, when the handler is on an ancestor: see step [8](#migrate-direct-events).
- **Bubbling events that now also call handlers of ancestors**: see step [11](#migrate-ancestors).

## 1. Drop the `on` prefix \{#migrate-on-prefix}

The prefix still works, with a deprecation warning.

```ts
// Before
await fireEvent(input, 'onFocus');
// After
await fireEvent(input, 'focus');
```

## 2. Pass payloads in `nativeEvent` \{#migrate-native-event}

Modern `fireEvent` takes at most one event object, with only `nativeEvent`, `timeStamp` and `dispatch` keys. Other keys and extra arguments throw.

```ts
// Before
await fireEvent.press(button, { pageX: 20 });
await fireEvent.press(button, { nativeEvent: {}, target: button, currentTarget: button });
// After
await fireEvent.press(button, { nativeEvent: { pageX: 20 } });
await fireEvent.press(button); // The event sets `target` and `currentTarget`.
```

Common keys to change:

- **`preventDefault`, `stopPropagation` and `persist`**: remove them, also when they are mocks. The event has these methods.
- **`type`, `target` and `currentTarget`**: remove them. The event sets them.
- **Payload keys**, such as `key`, `shiftKey` and `pageX`: move them to `nativeEvent`. Handlers must also read them from `event.nativeEvent`.

If a test asserts that a mocked `preventDefault` was called, check the event that the handler got instead:

```ts
// Before
const preventDefault = jest.fn();
await fireEvent.press(link, { preventDefault });
expect(preventDefault).toHaveBeenCalled();
// After: `onPress` is a mock that calls `event.preventDefault()`
await fireEvent.press(link);
expect(onPress.mock.calls[0][0].defaultPrevented).toBe(true);
```

If the component handles the event itself, so the test can't get the event, assert the visible result instead.

## 3. Update assertions on the event \{#migrate-event-assertions}

Handlers now get a full [`SyntheticEvent`](/react-native-testing-library/docs/api/events/event-systems.md#synthetic-event), not the object you pass. An assertion on the exact event object fails, so check only the fields that matter.

```ts
await fireEvent(input, 'focus', { nativeEvent: { target: 1 } });

// Before
expect(onFocus).toHaveBeenCalledWith({ nativeEvent: { target: 1 } });
// After
expect(onFocus).toHaveBeenCalledWith(expect.objectContaining({ nativeEvent: { target: 1 } }));
// Or check the payload only
expect(onFocus.mock.calls[0][0].nativeEvent).toEqual({ target: 1 });
```

Press, touch and scroll events also add a [default payload](/react-native-testing-library/docs/api/events/fire-event-modern.md#default-payloads) to `nativeEvent`. For those, use `expect.objectContaining()` for `nativeEvent` too.

## 4. Use `UNSAFE_invokeHandler` for composite props and JavaScript callbacks \{#migrate-invoke-handler}

Modern `fireEvent` calls only props of host elements. It throws for event types React Native doesn't dispatch natively, like `changeText` or your own prop names. Call those props with [`UNSAFE_invokeHandler`](/react-native-testing-library/docs/api/events/unsafe-invoke-handler.md), or use [`fireEvent.changeText()`](/react-native-testing-library/docs/api/events/fire-event-modern.md#change-text) for a host `TextInput`.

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

## 5. Pass `dispatch` for third-party native events \{#migrate-dispatch}

Event types React Native doesn't know throw without `dispatch`. Match the component's handler prop type: `'direct'` for `DirectEventHandler`, `'bubbling'` for `BubblingEventHandler`. See [Custom events](/react-native-testing-library/docs/api/events/fire-event-modern.md#custom-events).

```ts
// Before
await fireEvent(pager, 'pageSelected', { nativeEvent: { position: 1 } });
// After
await fireEvent(pager, 'pageSelected', { nativeEvent: { position: 1 }, dispatch: 'direct' });
```

## 6. Don't rely on the `fireEvent` result \{#migrate-return-value}

Modern `fireEvent` resolves to `undefined`. Assert on rendered output or mocks instead. `UNSAFE_invokeHandler` still resolves to the handler's return value.

## 7. Review press timing \{#migrate-press-timing}

Modern `userEvent.press()` and `longPress()` don't wait 130 ms and 500 ms for Pressability's timers. Without `duration`, `longPress()` on a `Pressable`, `Touchable*`, `Text` or `TextInput` is long enough for any `delayLongPress`. For these elements, remove `duration` values that only matched `delayLongPress`, and fake-timer steps that only waited for a press.

Elements with their own responder handlers, like a `PanResponder` or a shape of `react-native-svg`, use their own timers. `longPress()` holds them for 500 ms by default, so keep a longer `duration` for them.

With `duration`, a touch shorter than `delayLongPress` (500 ms by default) still calls `onPress` instead of `onLongPress`, as in the legacy system. Keep `duration` in tests that check this.

```ts
// Before
await user.longPress(button, { duration: 1000 }); // `delayLongPress={1000}`
// After
await user.longPress(button);
```

## 8. Fire direct events on the element that has the handler \{#migrate-direct-events}

Direct events, such as `scroll`, `layout` and `selectionChange`, no longer reach handlers of ancestors.

```ts
// Before: `onScroll` is on the `ScrollView` around the text
await fireEvent.scroll(screen.getByText('Item 1'), { nativeEvent });
// After
await fireEvent.scroll(screen.getByTestId('scroll-view'), { nativeEvent });
```

`eventDiagnostics` warns when such an event calls no handler, with one exception. A `layout` or scroll event on a nested `ScrollView` saves the size or scroll position of that `ScrollView`. That counts as an effect, so there is no warning, even though the ancestor's handler isn't called. Check the target of these events yourself, above all in tests that assert a handler is not called.

To find most of them, run your tests in the legacy system first. It warns when a direct event reaches the handler of an ancestor, and names the element to use instead.

## 9. Check scroll positions and payloads \{#migrate-scroll}

Legacy `fireEvent.scroll()` fills in missing `contentOffset` values with `0`. The modern one uses the current scroll position. If the test needs a fixed position, pass both `x` and `y`.

```ts
await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { y: 200 } } });

// Before: scrolls to `{ x: 0, y: 0 }`
await fireEvent.scroll(scrollView);
// After: without `contentOffset`, it would stay at `{ x: 0, y: 200 }`
await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
```

`scrollBeginDrag`, `scrollEndDrag`, `momentumScrollBegin` and `momentumScrollEnd` now also get the [default scroll payload](/react-native-testing-library/docs/api/events/fire-event-modern.md#default-payloads). In the legacy system, they get only the `nativeEvent` you pass.

## 10. Fix events a device wouldn't emit \{#migrate-device-checks}

Modern `fireEvent` drops more events that a device wouldn't emit from the element, e.g. `change` on a disabled `Switch`. Both `fireEvent` and `userEvent` drop a press inside a `display: 'none'` view, and `userEvent.type()`, `clear()` and `paste()` do nothing on a `TextInput` inside one. A test that relied on such an event now calls no handler, and `eventDiagnostics` names the reason. See [Device checks](/react-native-testing-library/docs/api/events/fire-event-modern.md#device-checks).

Don't flip an assertion only to make the test pass. First decide what the test is meant to check.

**The element should ignore the event.** The old test passed for something that can't happen on a device, so assert that the handler isn't called:

```tsx
await render(<Switch testID="switch" disabled onChange={onChange} />);
await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });

// Before
expect(onChange).toHaveBeenCalled();
// After
expect(onChange).not.toHaveBeenCalled();
```

**The handler should run.** Render the element in a state that can receive the event, and keep the assertion:

```tsx
// Before
await render(<Switch testID="switch" disabled onChange={onChange} />);
// After
await render(<Switch testID="switch" onChange={onChange} />);

await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });
expect(onChange).toHaveBeenCalled();
```

## 11. Check handlers of ancestors \{#migrate-ancestors}

Bubbling events now also reach ancestors, so check tests that assert a handler is not called.

Press callbacks don't bubble: only one element handles a press, as on a device. For example, if you press a `TextInput` inside a `Pressable`, the `TextInput` handles the press, and the `Pressable`'s `onPress` isn't called. An ancestor that returns `true` from `onStartShouldSetResponderCapture` takes the press from its descendants. See [Press events](/react-native-testing-library/docs/api/events/fire-event-modern.md#press-events).

Elements that handle touches with their own responder handlers, like a `PanResponder` or a shape of `react-native-svg`, need `userEvent.press()`. Modern `fireEvent.press()` calls nothing on them:

```tsx
await render(
  <Svg>
    <Circle testID="circle" r={5} onPress={onPress} />
  </Svg>,
);

// Before
await fireEvent.press(screen.getByTestId('circle'));
// After
await userEvent.press(screen.getByTestId('circle'));
```

## Next

- [User Event (modern)](/react-native-testing-library/docs/api/events/user-event-modern.md)
- [Fire Event (modern)](/react-native-testing-library/docs/api/events/fire-event-modern.md)
- [How modern events work](/react-native-testing-library/docs/api/events/event-systems.md#how-modern-events-work)
