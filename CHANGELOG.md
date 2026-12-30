# Changelog

All notable changes to React Native Testing Library will be documented in this file, starting
with v14.

## Unreleased

### Features

- `userEvent.type()` accepts a `selection` option: `'all'` replaces the whole text, `{ start, end }`
  replaces a part of it, and `{ start }` types at that position. Unlike `clear()` followed by
  `type()`, it doesn't blur the `TextInput` between the two steps.
- Beta support for Vitest 4 or later and Bun 1.5 or later, with the mocks from the React Native
  Jest preset. Use the `reactNativeTesting()` plugin from `@testing-library/react-native/vitest`, or call
  `setupReactNativeTesting()` from `@testing-library/react-native/bun` in a preload file. See the
  [Vitest and Bun](https://oss.callstack.com/react-native-testing-library/docs/guides/vitest-and-bun)
  guide.

### Bug fixes

- `userEvent.type()` keeps an update that the app makes during the delay before a key, e.g. text
  formatted in `setTimeout`. Before, the key overwrote the update with the older text.
- `userEvent.type()` types and deletes an emoji as one character. Before, it split emoji such as
  😀 or 👍🏽 into several key presses, called `onChangeText` with a broken character, and could leave
  a part of the emoji at `maxLength` or after `{Backspace}`.

## 14.2.0

### Features

- `eventDiagnostics` warns when `fireEvent` or `userEvent` gets an element that was unmounted
  after the test queried it. Before, `fireEvent` skipped the event silently, `userEvent.type()`
  didn't warn either, and `userEvent.press()` warned about missing `responderGrant` and
  `responderRelease` handlers.

### Bug fixes

- `fireEvent` and `userEvent` threw an internal "Cannot access .container on unmounted test renderer"
  error when used after `screen.unmount()`. Now they skip the event, as for any other unmounted
  element.
- `userEvent.paste()` cuts the pasted text at the `maxLength` of the `TextInput`, as a device does.
- `aria-labelledby` on `View` accepts a comma-separated list of IDs, as React Native does, so
  `*ByLabelText`, `*ByRole` with `name`, and `toHaveAccessibleName()` find the referenced labels.
  On other components, such as `Text` and `TextInput`, it is still one ID, because React Native
  does not split it there.
- `userEvent.press()` and `userEvent.longPress()` call `onPressOut` with fake timers that don't mock
  `Date`, e.g. legacy fake timers. For this, they advance the timers by up to 130 ms more.

### Other changes

- The package ships as a bundle, so imports of most internal files, such as
  `@testing-library/react-native/dist/helpers/accessibility`, no longer work. Import from
  `@testing-library/react-native`, `@testing-library/react-native/pure`, or
  `@testing-library/react-native/matchers`.
- `toBeVisible()` no longer checks the `visible` prop of a host `Modal` element. This affects only
  custom `Modal` mocks, because React Native doesn't render a `Modal` with `visible={false}`.
- `getBy*` queries used after `screen.unmount()` throw an error that explains that the screen is no
  longer attached.

## 14.1.1

### Bug fixes

- `toBeDisabled()` and `toBeEnabled()` incorrectly reported an element as disabled when one of
  its ancestors was disabled. This is not how React Native works: it doesn't pass the disabled
  state down to children, so a `Pressable` inside a disabled `View` or `Pressable` still responds
  to presses and isn't reported as disabled to assistive technologies. The matchers now check
  only the element's own props, as the `disabled` option of `*ByRole` queries already did.
  Assert on the element that has the state, e.g. the button instead of the text inside it.
- A `TextInput` with `readOnly` is treated as non-editable, as React Native does: `fireEvent`
  and `userEvent` don't change its text, and `toBeDisabled()` and `*ByRole` queries with
  `disabled: true` match it. `readOnly` wins over `editable`.
- `toBeDisabled()` and `*ByRole` queries with `disabled: true` match a `Switch` with `disabled` on
  iOS.
- `toBeDisabled()` and `*ByRole` queries prefer `disabled` over `aria-disabled` and
  `accessibilityState.disabled` on `Text`, as React Native does. A `Text` with
  `disabled={false}` and `aria-disabled` is enabled.
- `fireEvent` delivers raw touch events (`touchStart`, `touchMove`, `touchEnd`, `touchCancel`)
  to a handler even when the nearest touch responder declines the touch, as a device does. Before,
  a child with `onStartShouldSetResponder` returning `false` stopped these events from reaching
  the `onTouchStart` of its ancestors. Responder-driven events like `press` still respect the
  responder.
- `fireEvent` calls the handler of a composite component from the latest render. Before, when
  React skipped the host element on a re-render, for example because it was memoized, an event
  could call the handler from an earlier render.
- Matcher type declarations no longer depend on the global `jest` namespace, fixing `TS2694` in
  TypeScript projects without `@types/jest` (e.g. when using `@jest/globals` or Vitest with
  `skipLibCheck: false`).
- Matchers on `expect` from `@jest/globals` no longer fail type-checking with `TS2339` when
  another library also adds matchers to `expect` (e.g. `expo-router/testing-library`).

## 14.1.0

### Features

- Added `fireEvent.layout()` to simulate the layout engine measuring an element, invoking the
  `onLayout` handler with a synthetic layout event. Unlike `fireEvent(element, 'layout')`, it
  does not bubble to parent elements.
- `fireEvent.scroll()` and `userEvent.scrollTo()` use the size from the last layout event on the
  same `ScrollView` as the default `layoutMeasurement`.
- Added `userEvent.accessibilityAction()` to dispatch a named accessibility action to an
  element, invoking its `onAccessibilityAction` handler.
- Added `userEvent.pullToRefresh()` to simulate the pull-to-refresh gesture on a host
  `ScrollView` element, invoking the `onRefresh` handler of its `refreshControl` prop.
- Added the `eventDiagnostics` configuration option. When enabled, `fireEvent` and `userEvent`
  log a warning when no handler is called, e.g. because the target is disabled, blocked by
  `pointerEvents`, or has no handler for the event. Off by default. See the
  [configuration docs](./website/docs/14.x/docs/api/misc/config.mdx#eventdiagnostics-option).
- Added support for React 19.3 (with `test-renderer@1.3`) and React Native 0.88.

### Bug fixes

- `userEvent.scrollTo()` emits a `scroll` event for the last step of a drag scroll, matching
  native behavior, and no longer emits `scroll` events when the scroll offset does not change.
- Fixed the `setImmediate` fallback in environments without it (e.g. jsdom) picking up Jest
  fake timers, which could make async utilities hang.

### Deprecations

- `fireEvent` warns when a direct event bubbles from a nested element to the host element that
  emits it, e.g. `scroll` from `ScrollView` content to the `ScrollView`. These events will stop
  bubbling in the next major version. See the
  [`fireEvent` docs](./website/docs/14.x/docs/api/events/fire-event.mdx) for the list of direct
  events.

## 14.0.1

### Bug fixes

- `waitFor` cleans up its timers when an error is thrown while printing the `onTimeout`
  output.
- `userEvent.type()`, `userEvent.clear()`, and `userEvent.paste()` include `selection` in the
  `TextInput` `change` event.

## 14.0.0

### Migration guide

See the [Migration to 14.x](./website/docs/14.x/docs/start/migration-v14.mdx) guide for
step-by-step upgrade instructions, codemods, and before/after examples.

### Breaking changes

- Dropped support for React 18. React 19.0.0 or newer is now required.
- Raised the minimum supported React Native version to 0.78.
- Raised the minimum supported Node.js version to `^22.13.0 || >=24`.
- Replaced the deprecated React Test Renderer with
  [Test Renderer](https://github.com/mdjastrzebski/test-renderer).
- Added a peer dependency on Test Renderer 1.x. Install the Test Renderer compatibility line
  that matches your React 19 minor version.
- Made the core rendering and event APIs async by default:
  - `render()` now returns `Promise<RenderResult>`.
  - `renderHook()` now returns `Promise<RenderHookResult>`.
  - `fireEvent()` and its helpers now return `Promise<void>`.
  - `act()` now always returns a Promise and should always be awaited.
- Removed the `renderAsync`, `renderHookAsync`, and `fireEventAsync` APIs. Use `render`,
  `renderHook`, and `fireEvent` instead.
- Removed the `update` alias. Use `rerender` instead.
- Removed the `getQueriesForElement` alias. Use `within` instead.
- Removed `UNSAFE_root`. Use `container` for the pseudo-element container or `root` for
  the first rendered host element.
- Removed legacy `UNSAFE_*` queries:
  - `UNSAFE_getAllByType`
  - `UNSAFE_getByType`
  - `UNSAFE_getAllByProps`
  - `UNSAFE_getByProps`
- Removed the `concurrentRoot` render and configuration option. Concurrent rendering is
  always enabled in v14.
- Removed the `createNodeMock` render option, which is not supported by the new Test Renderer
  integration.
- Removed the `unstable_validateStringsRenderedWithinText` render option. Text string
  validation is now always enabled.

### Notable changes

- Reintroduced the `container` API as a safe pseudo-element container, aligned with React
  Testing Library semantics.
- Query results and the rendered element tree now expose host elements only. Composite
  components are no longer visible through the test tree.
- Type definitions now use `TestInstance` from Test Renderer instead of
  `ReactTestInstance` from React Test Renderer.
- Suspended or hidden instances are now represented with React Native-like hidden props, such
  as `display: 'none'`, so visibility queries and matchers behave closer to runtime behavior.
- `fireEvent.press()` and `fireEvent.scroll()` now pass default synthetic native event objects
  to handlers and deep-merge any event props supplied by the test.
- Accessible name calculation now follows React Native inputs more closely, including
  `TextInput` placeholder handling, child accessible name concatenation, and stricter
  `getByRole(..., { name })` matching.
- `configure`, `render`, `renderHook`, and `userEvent.setup` now warn when unknown options are
  passed, helping catch stale or misspelled options during migration.
- Text strings rendered outside of React Native `<Text>` components now throw, matching
  React Native runtime behavior.

### Test Renderer versions

Install the Test Renderer version that matches your React 19 minor version:

| React version | Recommended Test Renderer version |
| ------------- | --------------------------------- |
| `19.2`        | `test-renderer@1.2`               |
| `19.1`        | `test-renderer@1.1`               |
| `19.0`        | `test-renderer@1.0`               |

Older Test Renderer lines may not support newer React 19 features in tests. Newer Test
Renderer lines can produce peer dependency warnings, or an install error with `npm`. See the
[Test Renderer React 19 compatibility lines](https://github.com/mdjastrzebski/test-renderer#react-19-compatibility-lines)
for the latest recommendations.

### Codemods

Two codemods are available to automate the most common v14 upgrade work:

- `rntl-v14-update-deps` updates dependencies by removing React Test Renderer packages,
  adding Test Renderer, and updating React Native Testing Library.
- `rntl-v14-async-functions` updates test code for async `render`, `renderHook`, `fireEvent`,
  `act`, `rerender`, and `unmount` usage.

### Full changelog

See the full GitHub comparison:
https://github.com/callstack/react-native-testing-library/compare/v13.3.3...v14.0.0
