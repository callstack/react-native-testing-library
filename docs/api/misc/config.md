> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# Configuration

## `configure`

```ts
type Config = {
  /** Default timeout, in ms, for `waitFor` and `findBy*` queries. */
  asyncUtilTimeout: number;

  /** Default value for `includeHiddenElements` query option. */
  defaultIncludeHiddenElements: boolean;

  /** Warn when `fireEvent` or a `userEvent` interaction calls no handler. Off by default. */
  eventDiagnostics: boolean;

  /** Event system used by `fireEvent` and `userEvent`. Defaults to `'legacy'`. */
  eventSystem: 'legacy' | 'modern';

  /** Default options for `debug` helper. */
  defaultDebugOptions?: Partial<DebugOptions>;
};

type ConfigAliasOptions = {
  /** RTL-compatibility alias for `defaultIncludeHiddenElements`. */
  defaultHidden: boolean;
};

function configure(options: Partial<Config & ConfigAliasOptions>) {}
```

### `asyncUtilTimeout` option

Default timeout, in ms, for async helper functions (`waitFor`, `waitForElementToBeRemoved`) and `findBy*` queries. Defaults to 1000 ms.

### `defaultIncludeHiddenElements` option

Default value for [includeHiddenElements](/react-native-testing-library/docs/api/queries.md#includehiddenelements-option) query option for all queries. The default value is set to `false`, so all queries will not match [elements hidden from accessibility](/react-native-testing-library/docs/api/misc/accessibility.md#ishiddenfromaccessibility). This is because the users of the app would not be able to see such elements.

This option is also available as `defaultHidden` alias for compatibility with [React Testing Library](https://testing-library.com/docs/dom-testing-library/api-configuration/#defaulthidden).

### `eventDiagnostics` option

_Added in v14.1.0_

Logs a warning when `fireEvent` or `userEvent` doesn't call any handler, so a test doesn't silently do nothing. Defaults to `false`. It works in both the legacy and the [modern](#eventsystem-option) event system. For the events the modern event system drops, see [Device checks](/react-native-testing-library/docs/api/events/fire-event-modern.md#device-checks).

A warning is logged in these cases:

- The element is hidden by `display: 'none'`, on itself or an ancestor (modern event system only, for touch and pointer events, `press`, and `userEvent.press()`, `longPress()`, `type()`, `clear()` and `paste()`). The warning shows the element that sets `display: 'none'`. This takes precedence over the other warnings.
- The handler is on a disabled element, e.g. a `Pressable` with `disabled={true}`.
- The element is a non-editable `TextInput` (`editable={false}`). It blocks most events, including `changeText`, `focus`, `blur`, `press` and `submitEditing`, also when the handler is on one of its ancestors. The warning shows the `TextInput`.
- The element is blocked by `pointerEvents`, e.g. it is inside a `View` with `pointerEvents="none"`. The warning shows the element that sets `pointerEvents`. This takes precedence over the disabled warning, because the event wouldn't reach the element even if it were enabled.
- Neither the element nor any of its ancestors has a handler for the event. For direct events like `layout`, which don't bubble, only the element itself is checked.
- The element was unmounted after the test queried it, e.g. by a re-render, so the event is skipped. Query the element again after the update. This takes precedence over the native state exception below.
- The element is a disabled `Switch` and the event is `change` (modern event system only).
- The element that handles the press has no callback for it, e.g. `fireEvent.press` on a `Pressable` with only `onLongPress` (modern event system only). No warning is logged when an element declines the touch.
- `fireEvent.press` is used on an element that handles touches with its own responder handlers, like a `PanResponder` (modern event system only). Use `userEvent.press()` instead.
- An ancestor takes the touch with `onStartShouldSetResponderCapture`, so a descendant with press handlers doesn't get it (modern event system only). The warning shows the element that captures the touch.

A `userEvent` interaction, like `press()` or `type()`, dispatches several events. It warns only when none of them called a handler. For example, `longPress()` on an element that has only `onPress` warns, because `longPress()` doesn't dispatch a `press` event.

No warning is logged when the event updates native state, e.g. `fireEvent.changeText` or `userEvent.type` on an uncontrolled `TextInput`. Turn it on while debugging a test, or for the whole test suite in your Jest setup file:

```ts
configure({ eventDiagnostics: true });
```

### `eventSystem` option

_Added in v14.3.0_

Event system used by `fireEvent` and `userEvent`. Defaults to `'legacy'`. [`UNSAFE_invokeHandler`](/react-native-testing-library/docs/api/events/unsafe-invoke-handler.md) works the same in both.

- `'legacy'`: the simplified event system RNTL has used from the beginning. v15 will remove it. See [Fire Event](/react-native-testing-library/docs/api/events/fire-event.md) and [User Event](/react-native-testing-library/docs/api/events/user-event.md).
- `'modern'` (recommended): simulates React Native's event dispatch, with direct and bubbling events and `SyntheticEvent` objects. See [Fire Event (modern)](/react-native-testing-library/docs/api/events/fire-event-modern.md) and [User Event (modern)](/react-native-testing-library/docs/api/events/user-event-modern.md).

```ts
configure({ eventSystem: 'modern' });
```

See [Event Systems](/react-native-testing-library/docs/api/events/event-systems.md) for the differences and how to enable it.

### `defaultDebugOptions` option

Default [debug options](/react-native-testing-library/docs/api/screen.md#debug) to be used when calling `debug()`. These default options will be overridden by the ones you specify directly when calling `debug()`.

## `resetToDefaults()`

```ts
function resetToDefaults() {}
```

## Environment variables

### `RNTL_SKIP_AUTO_CLEANUP`

Set to `true` to disable automatic `cleanup()` after each test. It works the same as importing `react-native-testing-library/dont-cleanup-after-each` or using `react-native-testing-library/pure`.

```shell
$ RNTL_SKIP_AUTO_CLEANUP=true jest
```

### `RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS`

Set to `true` to disable auto-detection of fake timers. This might be useful in rare cases when you want to use non-Jest fake timers. See [issue #886](https://github.com/callstack/react-native-testing-library/issues/886) for more details.

```shell
$ RNTL_SKIP_AUTO_DETECT_FAKE_TIMERS=true jest
```
