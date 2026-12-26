# Event Dispatch: `fireEvent` vs `userEvent`

RNTL has two ways to trigger events. Neither goes through React Native's native event system. Both find `on*` props in the rendered tree and call them inside `act()`.

Both are built on the shared event subsystem in `src/events/`, which also holds `fireEvent` itself:

| File                                        | Contents                                                                                |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `fire-event.ts`                             | Public `fireEvent` API                                                                  |
| `handler.ts`                                | Finding the `on*` handler for an event name in props                                    |
| `propagation.ts`                            | Bubbling vs direct events, walking up host and composite elements                       |
| `is-enabled.ts`                             | Whether a device would deliver the event: `pointerEvents`, `editable`, touch responders |
| `dispatch.ts`                               | `dispatchEvent()`: calls the target's own handler in `act()`, used by `userEvent`       |
| `warnings.ts`                               | `eventDiagnostics` warnings for `fireEvent`, and helpers shared with `userEvent`        |
| `builders/`                                 | [Event payloads](event-payloads.md), matching what React Native sends on a device       |
| `native-state.ts`, `update-native-state.ts` | [Native state](native-state.md) and how `fireEvent` updates it                          |

`src/user-event/` is a separate module on top of `src/events/` and imports it only through `src/events/index.ts`.

## `fireEvent`

`src/events/fire-event.ts` is the public API. It calls a single handler for a single event, found with `findEventHandler()` from `src/events/propagation.ts`. The work is in finding the right handler:

- It starts at the target and moves up the tree until it finds a handler. It also checks props of composite components, not only host elements.
- Direct events (see [Native event propagation](native-events.md)) still bubble, with a warning when they reach an ancestor that emits them. `fireEvent.layout()` only checks the target.
- It mimics cases where a device would not deliver the event, like [`pointerEvents`](https://reactnative.dev/docs/view#pointerevents), a non-editable `TextInput`, or a touch responder that declines.
- Raw touch events, like `touchStart`, reach every ancestor of the touched view, whether or not a responder accepts the touch.
- Event names can have the `on` prefix or not. Handlers are looked up by the name as passed. Event rules use the name without the prefix, from `normalizeEventType()`. A parameter named `unprefixedEventType` needs that form.
- `skippedTargets` lists the elements that have a handler but cannot receive the event, nearest first. It separates "the handler is blocked" from "there is no handler".

## `userEvent`

`src/user-event/` simulates a whole interaction (press, type, scroll, …) as a realistic sequence of events with delays between them. The sequences are based on how React Native behaves on real devices.

Each step uses `dispatchEvent()`, which only calls the target's own handler. It doesn't bubble or check whether the element is enabled. Each action does those checks itself, so the rules for an interaction live in one place.

For the `eventDiagnostics` warning, each action tracks itself with an `Interaction` from `src/user-event/utils/interaction.ts`:

- Dispatch events with `interaction.dispatchEvent()`, so it records whether any handler ran. Events go to `interaction.target`, which is the element the action was called with, unless the action moves it (as `press()` does when an ancestor handles the press). If the action has to call a handler itself, record it with `interaction.recordEvent()` (as `pullToRefresh()` does for `onRefresh` on the `refreshControl` prop).
- Events on an unmounted element have no effect, even if they updated its native state. A handler can unmount the element during the interaction, so `wasTargetMountedAtStart` holds the state from the start.
- Set `hasUpdatedNativeState` when the action writes to `nativeState`.
- Add elements that could handle the action but don't accept it to `skippedTargets`: disabled, non-editable `TextInput`, blocked by `pointerEvents`, or with a responder that declines the touch. The warning first reports the ones blocked by `pointerEvents`, with the element that blocks them (`getPointerEventsBlocker()`). Otherwise it reports the disabled ones (`computeAriaDisabled()`, which includes non-editable `TextInput`; when all of them are non-editable `TextInput`, the message calls them non-editable, see `formatDisabledTargets()`), and skips the warning if every skipped element has a responder that declines the touch. Text actions (`type()`, `clear()`, `paste()`) add the `TextInput` when it is non-editable or blocked by `pointerEvents`.
- Call `warnAboutUnhandledInteraction()` from `src/user-event/utils/warnings.ts` at the end. It warns only if no handler ran and native state didn't change.

## Guidelines

- To change which handler gets a single event, change `fireEvent`. To make an interaction more realistic, change the `userEvent` action.
- Keep `dispatchEvent()` simple.
- Put event rules that both need, like the `pointerEvents` and `editable` checks, in `src/events/`. They may build on general helpers from `src/helpers/` (for example `isEditableTextInput`). Code used only by `userEvent`, like delays and scroll steps, stays in `src/user-event/`.
- Event sequences should match a real device. Check on a device before changing one, and update [Observed device behavior](#observed-device-behavior).

## Sources

`setup()` in `src/user-event/setup/setup.ts` is based on [`testing-library/user-event`](https://github.com/testing-library/user-event/blob/7a305dee9ab833d6f338d567fc2e862b4838b76a/src/setup/setup.ts#L121).

## Observed device behavior

- **Press:** `longPress` comes before `pressOut`. `press` comes after `pressOut`, as [the React Native docs](https://reactnative.dev/docs/pressable#onpress) say. On a device, a very short press (less than 130 ms) can emit `press` before `pressOut`. `userEvent` ignores this, because most real presses are longer.
- **Press duration:** React Native [delays `pressOut`](https://github.com/facebook/react-native/blob/50e38cc9f1e6713228a91ad50f426c4f65e65e1a/packages/react-native/Libraries/Pressability/Pressability.js#L264) until 130 ms have passed since press in, measured with `Date.now()`. The default delay of a long press (500 ms) comes from the same file. `press()` waits for the rest of that time, so that it does not return before `pressOut`. It uses the measured time and not the requested duration, because real timers can fire slightly early relative to `Date.now()`.
- **Maximum text length:** when a `TextInput` has reached `maxLength`, iOS and React Native Web emit only `keyPress`. Android emits no events.
- **Content size:** only a multiline `TextInput` emits [`contentSizeChange`](https://reactnative.dev/docs/textinput#oncontentsizechange). `estimateTextContentSize()` uses the number of lines and the longest line. It ignores the font and the letter widths.
- **Caret position:** since React Native 0.85, `change` reports the caret in `nativeEvent.selection` on all platforms. Older React Native types do not declare it.
- **Scroll:** `scroll` is emitted for every drag and momentum step, including the last. `scrollEndDrag` and `momentumScrollEnd` repeat the last offset. A vertical scroll has no horizontal part, and the other way around.
- **Pull to refresh:** `refreshControl` is an element in a prop, not a rendered host instance. `dispatchEvent()` cannot reach its `onRefresh` handler, so `pullToRefresh()` calls it.

## Warnings

- `pointerEvents` is checked before the disabled state, because it blocks an event even if the element is enabled.
- A responder that declines the touch is a deliberate way to block events, so it does not cause a warning.
- An event that updates native state had an effect, so it does not cause a warning. An example is `changeText` on an uncontrolled `TextInput`.
- Blockers are often large containers, so they are printed without their children.
