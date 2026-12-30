> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# User Event interactions (modern)

> **Recommended**, but not yet the default. [Enable it](/react-native-testing-library/docs/api/events/event-systems.md#enable) in your Jest setup. See the [legacy version](/react-native-testing-library/docs/api/events/user-event.md).



_Added in v14.3.0_

:::note Coming from legacy?
See [Migrate to Modern Events](/react-native-testing-library/docs/start/modern-events-migration.md).
:::

User Event simulates a whole user interaction, like a press or typing text. Each interaction emits the **sequence of events** a device emits.

Prefer User Event for the interactions it supports. For other events, use [Fire Event](/react-native-testing-library/docs/api/events/fire-event-modern.md), which fires a single event.

```tsx
import { Pressable, Text, TextInput } from 'react-native';
import { render, screen, userEvent } from '@testing-library/react-native';

test('types a name and submits it', async () => {
  const onSubmit = jest.fn();
  const user = userEvent.setup();
  await render(
    <>
      <TextInput placeholder="Name" />
      <Pressable onPress={onSubmit}>
        <Text>Submit</Text>
      </Pressable>
    </>,
  );

  await user.type(screen.getByPlaceholderText('Name'), 'Alice');
  await user.press(screen.getByText('Submit'));

  expect(screen.getByPlaceholderText('Name')).toHaveDisplayValue('Alice');
  expect(onSubmit).toHaveBeenCalledTimes(1);
});
```

All interactions return a promise, so always `await` them.

If an interaction calls no handler, turn on [`eventDiagnostics`](/react-native-testing-library/docs/api/misc/config.md#eventdiagnostics-option). It logs a warning with the reason, such as a non-editable `TextInput`.

## `setup()` \{#setup}

```ts
userEvent.setup(options?: {
  delay?: number;
  advanceTimers?: (delay: number) => Promise<void> | void;
}): UserEventInstance;
```

Creates a User Event instance, whose methods trigger the interactions below. The methods are also available directly on `userEvent`, with default options.

```ts
import { userEvent } from '@testing-library/react-native';

const user = userEvent.setup();
await user.press(element);
```

### Options \{#setup-options}

- `delay`: the delay, in ms, between events of an interaction, e.g. between keystrokes. Defaults to `0`, which still moves each event to a later macrotask.
- `advanceTimers`: a function that advances fake timers by the given delay. The default works with both real timers and Jest fake timers.

## `press()` \{#press}

```ts
press(instance: TestInstance): Promise<void>;
```

```tsx
import { Pressable, Text } from 'react-native';
import { render, screen, userEvent } from '@testing-library/react-native';

test('presses the button', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <Text>Submit</Text>
    </Pressable>,
  );

  const user = userEvent.setup();
  await user.press(screen.getByText('Submit'));

  expect(onPress).toHaveBeenCalledTimes(1);
});
```

Simulates a tap on the element. If you press text inside a `Pressable`, the `Pressable` handles the press, as on a device. See [Press events](/react-native-testing-library/docs/api/events/fire-event-modern.md#press-events) for the exact rules, and for presses that call nothing.

The element that handles the press gets `onPressIn`, `onPressOut` and `onPress`, in this order.

The callbacks are called directly, without running Pressability's timers. The touch lasts the `delay` option of `setup()`, so `press()` doesn't need fake timers. Pressability timing props, like `delayPressIn`, `delayPressOut` and `minPressDuration`, are ignored.

### Sequence of events \{#press-sequence}

- `pressIn`: gets the `responderGrant` event.
- `pressOut`: gets the `responderRelease` event.
- `press`: gets the same `responderRelease` event.

An element that handles touches with its own responder handlers, like a `PanResponder` or a shape of `react-native-svg`, gets `onResponderGrant`, `onResponderStart`, `onResponderEnd` and `onResponderRelease` instead, in this order. Each one gets its own event.

Each event's `nativeEvent` is a touch at `0, 0`. `changedTouches` holds the touch, and `touches` holds it when the touch starts and is empty when it ends. `event.target` is the element the touch landed on, and `event.currentTarget` is the element that handles the press.

## `longPress()` \{#longpress}

```ts
longPress(instance: TestInstance, options?: { duration?: number }): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.longPress(element);
```

Simulates a long press on the element. The same element handles it as for [`press()`](#press), and gets `onPressIn`, `onLongPress` and `onPressOut`, in this order.

Without `duration`, the touch is always long enough for `onLongPress`, whatever the element's `delayLongPress`, and the test doesn't wait for it. An element with its own responder handlers is the exception: the touch lasts 500 ms, see [Sequence of events](#longpress-sequence).

`onPress` is called after `onPressOut`, instead of `onLongPress`, when the element has no `onLongPress`, or when `duration` is too short for a long press.

### Options \{#longpress-options}

- `duration`: how long the touch lasts, in ms. It is a long press only if it reaches the element's `delayLongPress` (500 ms by default). `delayPressIn`, or `unstable_pressDelay` of `Pressable`, adds to a custom `delayLongPress`. The test waits for this time, so use fake timers for long durations. Pass it to test a touch that is too short, or to give timers in your component time to run.

### Sequence of events \{#longpress-sequence}

- `pressIn`: gets the `responderGrant` event.
- `longPress`: only when the touch is long enough. Gets the same `responderGrant` event, with `event.currentTarget` set to `null`, as Pressability calls it from a timer.
- `pressOut`: gets the `responderRelease` event.
- `press`: only when the element has no `onLongPress`, or the touch is too short. Gets the same `responderRelease` event.

An element that handles touches with its own responder handlers gets `onResponderGrant` and `onResponderStart`, then `onResponderEnd` and `onResponderRelease`. It can have its own long press timer, so the touch lasts 500 ms by default. Use fake timers, or pass `duration`.

## `type()` \{#type}

```ts
type(
  instance: TestInstance,
  text: string,
  options?: {
    skipPress?: boolean;
    skipBlur?: boolean;
    submitEditing?: boolean;
    selection?: 'all' | { start: number; end?: number };
  }
): Promise<void>;
```

```tsx
import { TextInput } from 'react-native';
import { render, screen, userEvent } from '@testing-library/react-native';

test('types the name', async () => {
  const onChangeText = jest.fn();
  await render(<TextInput placeholder="Name" onChangeText={onChangeText} />);

  const user = userEvent.setup();
  await user.type(screen.getByPlaceholderText('Name'), 'Alice');

  expect(onChangeText).toHaveBeenLastCalledWith('Alice');
  expect(screen.getByPlaceholderText('Name')).toHaveDisplayValue('Alice');
});
```

Simulates focusing a `TextInput`, typing `text` one character at a time, and leaving the element.

- Supports only host `TextInput` elements. Throws for other elements.
- Emits no events when the `TextInput` is not editable (`editable={false}` or `readOnly`), `pointerEvents` blocks it, or `display: 'none'` hides it or an ancestor.
- Saves the typed text as the value of an uncontrolled `TextInput`, so `toHaveDisplayValue()` sees it.
- A character that would exceed `maxLength` emits only `keyPress`.

:::note
This function adds text to the text already in the input (from `value`, `defaultValue` or earlier typing). To replace it, use the `selection: 'all'` option. [`clear()`](#clear) also leaves the element, so `onBlur` handlers run with empty text.
:::

### Options \{#type-options}

- `skipPress`: if `true`, `pressIn` and `pressOut` are not emitted.
- `skipBlur`: if `true`, `endEditing` and `blur` are not emitted when typing is complete.
- `submitEditing`: if `true`, `submitEditing` is emitted after typing the text.
- `selection`: text to select before typing, by default none, with the cursor at the end of the text:

  - `'all'`: selects the whole text, so the first key replaces it.
  - `{ start, end }`: selects the text from index `start` up to, but not including, index `end`. The first key replaces it.
  - `{ start }`: moves the cursor to index `start` without selecting text.

  Indexes are limited to the text length. An index inside an emoji moves to the edge of the emoji.

```ts
// Each call starts with the text 'Hello world'
await user.type(textInput, 'Bye', { selection: 'all' }); // 'Bye'
await user.type(textInput, 'there', { selection: { start: 6, end: 11 } }); // 'Hello there'
await user.type(textInput, ' big', { selection: { start: 5 } }); // 'Hello big world'
```

### Sequence of events \{#type-sequence}

The sequence depends on the `multiline` prop and the options.

Events marked _bubbling_ also reach handlers of the ancestors of the `TextInput`. The others reach only the `TextInput`.

**Entering the element**:

- `pressIn` (unless `skipPress`): calls the `TextInput`'s own `onPressIn` with the same `responderGrant` event as [`press()`](#press-sequence).
- `focus` (bubbling): `nativeEvent` is `{ target: 0 }`.
- `pressOut` (unless `skipPress`): calls the `TextInput`'s own `onPressOut` with the same `responderRelease` event as [`press()`](#press-sequence).

**Selecting text** (only with `selection`):

- `selectionChange` (direct): `nativeEvent` is `{ selection: { start, end } }`, with the selected range.

**Typing (for each character)**:

- `keyPress` (bubbling): `nativeEvent` is `{ key }`.
- `change` (bubbling): `nativeEvent` is `{ text, target: 0, eventCount: 0, selection }`, with the full new text.
- `changeText`: calls `onChangeText(text)` with the full new text, right after the input's own `onChange` and before the `onChange` of its ancestors. It isn't called when a capture handler stops propagation before the input, or when the input's `onChange` throws.
- `selectionChange` (direct): `nativeEvent` is `{ selection: { start, end } }`, with the cursor after the last change.
- `contentSizeChange` (direct, only `multiline`): `nativeEvent` is `{ contentSize: { width, height }, target: 0 }`.

**Leaving the element**:

- `submitEditing` (bubbling, only with `submitEditing: true`): `nativeEvent` is `{ text, target: 0 }`.
- `endEditing` (bubbling, unless `skipBlur`): `nativeEvent` is `{ text, target: 0 }`.
- `blur` (bubbling, unless `skipBlur`): `nativeEvent` is `{ target: 0 }`.

## `clear()` \{#clear}

```ts
clear(instance: TestInstance): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.clear(textInput);
```

Simulates clearing the content of a `TextInput`: focusing it, selecting all text, pressing backspace and leaving it.

- Supports only host `TextInput` elements. Throws for other elements.
- Emits no events when the `TextInput` is not editable (`editable={false}` or `readOnly`), `pointerEvents` blocks it, or `display: 'none'` hides it or an ancestor.

### Sequence of events \{#clear-sequence}

Bubbling events also reach handlers of the ancestors of the `TextInput`, as in [`type()`](#type-sequence).

**Entering the element**:

- `focus` (bubbling)

**Selecting all content**:

- `selectionChange` (direct): selection from `0` to the text length.

**Pressing backspace**:

- `keyPress` (bubbling): `nativeEvent` is `{ key: 'Backspace' }`.
- `change` (bubbling): with empty text.
- `changeText`: calls `onChangeText('')`, at the same point as in [`type()`](#type-sequence).
- `selectionChange` (direct)
- `contentSizeChange` (direct, only `multiline`)

**Leaving the element**:

- `endEditing` (bubbling)
- `blur` (bubbling)

## `paste()` \{#paste}

```ts
paste(instance: TestInstance, text: string): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.paste(textInput, 'Text to paste');
```

Simulates pasting `text` into a `TextInput`, replacing its content.

- Cuts `text` to the `maxLength` of the `TextInput`. The events get the shortened text.
- Supports only host `TextInput` elements. Throws for other elements.
- Emits no events when the `TextInput` is not editable (`editable={false}` or `readOnly`), `pointerEvents` blocks it, or `display: 'none'` hides it or an ancestor.

### Sequence of events \{#paste-sequence}

Bubbling events also reach handlers of the ancestors of the `TextInput`, as in [`type()`](#type-sequence).

**Entering the element**:

- `focus` (bubbling)

**Selecting all content**:

- `selectionChange` (direct)

**Pasting the text**:

- `change` (bubbling): with the pasted text.
- `changeText`: calls `onChangeText(text)`, at the same point as in [`type()`](#type-sequence).
- `selectionChange` (direct)
- `contentSizeChange` (direct, only `multiline`)

**Leaving the element**:

- `endEditing` (bubbling)
- `blur` (bubbling)

## `scrollTo()` \{#scroll-to}

```ts
scrollTo(
  instance: TestInstance,
  options: {
    y: number;
    momentumY?: number;
    contentSize?: { width: number; height: number };
    layoutMeasurement?: { width: number; height: number };
  } | {
    x: number;
    momentumX?: number;
    contentSize?: { width: number; height: number };
    layoutMeasurement?: { width: number; height: number };
  }
): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.scrollTo(scrollView, { y: 100, momentumY: 200 });
```

Simulates a user scrolling a host `ScrollView`. `FlatList` and `SectionList` are accepted, as they render a host `ScrollView`. Throws for other elements.

Pass options that match the scroll direction. Options for the other direction throw an error:

- Vertical `ScrollView` (default, or `horizontal={false}`): `y`, and optionally `momentumY`.
- Horizontal `ScrollView` (`horizontal={true}`): `x`, and optionally `momentumX`.

Each scroll starts with a drag: the user moves the content with a finger to `y` or `x`. An optional momentum scroll can follow. In it, the content keeps moving to `momentumY` or `momentumX` after the finger lifts.

The scroll starts at the current position of the `ScrollView`, initially `{ x: 0, y: 0 }`. Earlier `scrollTo()` calls, and [`fireEvent.scroll()`](/react-native-testing-library/docs/api/events/fire-event-modern.md#scroll) calls with a `contentOffset`, change this position.

### Options \{#scroll-to-options}

- `y`: target vertical offset of the drag.
- `x`: target horizontal offset of the drag.
- `momentumY`: target vertical offset of the momentum scroll.
- `momentumX`: target horizontal offset of the momentum scroll.
- `contentSize`: `contentSize` of the scroll events. Defaults to `{ width: 0, height: 0 }`.
- `layoutMeasurement`: `layoutMeasurement` of the scroll events. Defaults to the size from the last [`fireEvent.layout()`](/react-native-testing-library/docs/api/events/fire-event-modern.md#layout) on the `ScrollView`, or `{ width: 0, height: 0 }`.

To scroll a `FlatList` or another `VirtualizedList`, pass `contentSize` and `layoutMeasurement`, so it can update the rendered items.

### Sequence of events \{#scroll-sequence}

All scroll events are direct: they reach only the `ScrollView`. Each gets a `SyntheticEvent` whose `nativeEvent` has the current `contentOffset`, `contentSize`, `layoutMeasurement`, `contentInset` (all `0`), `velocity` (`{ x: 0, y: 0 }`), `responderIgnoreScroll: true` and `target: 0`.

User Event emits several intermediate `scroll` events. Don't rely on their number or values, as they may change in future versions.

**Drag scroll**:

- `contentSizeChange`: calls the `ScrollView`'s own `onContentSizeChange(width, height)` with the `contentSize` option, or `0, 0`.
- `scrollBeginDrag`: at the start offset.
- `scroll`: zero or more events; none if the offset doesn't change.
- `scrollEndDrag`: at the drag's end offset.

**Momentum scroll (only with `momentumY` or `momentumX`)**:

- `momentumScrollBegin`: at the drag's end offset.
- `scroll`: zero or more events; none if the offset doesn't change.
- `momentumScrollEnd`: at the momentum's end offset.

## `pullToRefresh()` \{#pull-to-refresh}

_Added in v14.1.0_

```ts
pullToRefresh(instance: TestInstance): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.pullToRefresh(scrollView);
```

Simulates the pull-to-refresh gesture on a host `ScrollView`, calling `onRefresh()` of its `refreshControl` prop without arguments. `FlatList` and `SectionList` are accepted, as they render a host `ScrollView`. Throws for other elements.

If the element has no `refreshControl` prop, or its `RefreshControl` has no `onRefresh`, the call resolves without doing anything.

## `accessibilityAction()` \{#accessibilityaction}

_Added in v14.1.0_

```ts
accessibilityAction(instance: TestInstance, actionName: string): Promise<void>;
```

```ts
const user = userEvent.setup();
await user.accessibilityAction(slider, 'increment');
```

Simulates an assistive technology, like a screen reader, triggering the named accessibility action on the element, calling its `onAccessibilityAction` handler.

`actionName` autocompletes the [standard React Native actions](https://reactnative.dev/docs/accessibility#accessibility-actions) (`activate`, `increment`, `decrement`, `longpress`, `magicTap`, `escape`, `expand`, `collapse`), but any custom action name is accepted.

As with a real assistive technology, the action must be reachable. It throws when:

- The element isn't a host element.
- The action isn't declared in the element's `accessibilityActions` prop.
- The element is disabled: it has `aria-disabled` or `accessibilityState={{ disabled: true }}`, or it is a disabled `Text` or `Switch`, or a non-editable `TextInput`.

### Sequence of events \{#sequence-of-events}

- `accessibilityAction` (direct): reaches only the element. `nativeEvent` is `{ actionName }`.

## How handlers are called \{#how-handlers-are-called}

User Event calls handlers as React Native does:

- Native events, like `focus`, `change` or `scroll`, pass a [`SyntheticEvent`](/react-native-testing-library/docs/api/events/event-systems.md#synthetic-event) to handlers. Bubbling events also reach the ancestors of the element, and direct events reach only the element. See [Dispatch](/react-native-testing-library/docs/api/events/event-systems.md#dispatch).
- Press callbacks (`onPressIn`, `onPressOut`, `onPress`, `onLongPress`) are called on the element that handles the press. See [Press events](/react-native-testing-library/docs/api/events/fire-event-modern.md#press-events).
- Callbacks that components call from JavaScript, like `onChangeText(text)`, are called on the target element only, with the arguments React Native passes.

The handlers of each event run inside async `act`, so their state updates are rendered before the next event.

## Next

- [Fire Event (modern)](/react-native-testing-library/docs/api/events/fire-event-modern.md)
- [Migrate to Modern Events](/react-native-testing-library/docs/start/modern-events-migration.md)
