> For AI agents: the complete documentation index is available at /react-native-testing-library/llms.txt, the full documentation bundle is available at /react-native-testing-library/llms-full.txt.

# API Overview

React Native Testing Library consists of following APIs:

- [`render` function](/react-native-testing-library/docs/api/render.md) - render your UI components for testing purposes
- [`screen` object](/react-native-testing-library/docs/api/screen.md) - access rendered UI:
  - [Queries](/react-native-testing-library/docs/api/queries.md) - find relevant components by various predicates: role, text, test ids, etc
  - Lifecycle methods: [`rerender`](/react-native-testing-library/docs/api/screen.md#rerender), [`unmount`](/react-native-testing-library/docs/api/screen.md#unmount)
  - Helpers: [`debug`](/react-native-testing-library/docs/api/screen.md#debug), [`toJSON`](/react-native-testing-library/docs/api/screen.md#tojson), [`root`](/react-native-testing-library/docs/api/screen.md#root)
- [Jest matchers](/react-native-testing-library/docs/api/jest-matchers.md) - validate assumptions about your UI
- [Event Systems](/react-native-testing-library/docs/api/events/event-systems.md) - which event API and event system to use, and how to switch to the modern one
- [User Event](/react-native-testing-library/docs/api/events/user-event.md) - simulate common user interactions like [`press`](/react-native-testing-library/docs/api/events/user-event.md#press) or [`type`](/react-native-testing-library/docs/api/events/user-event.md#type) in a realistic way
  - [User Event (modern)](/react-native-testing-library/docs/api/events/user-event-modern.md) - the same API in the modern event system
- [Fire Event](/react-native-testing-library/docs/api/events/fire-event.md) - simulate any component event in a simplified way
  - [Fire Event (modern)](/react-native-testing-library/docs/api/events/fire-event-modern.md) - `fireEvent` in the modern event system, with a different signature
- [`UNSAFE_invokeHandler`](/react-native-testing-library/docs/api/events/unsafe-invoke-handler.md) - call a handler prop directly, for callbacks that no event reaches
- Misc APIs:
  - [`renderHook` function](/react-native-testing-library/docs/api/misc/render-hook.md) - render hooks for testing
  - [Async utils](/react-native-testing-library/docs/api/misc/async.md): `findBy*` queries, `waitFor`, `waitForElementToBeRemoved`
  - [Configuration](/react-native-testing-library/docs/api/misc/config.md): `configure`, `resetToDefaults`
  - [Accessibility](/react-native-testing-library/docs/api/misc/accessibility.md): accessible name, `isHiddenFromAccessibility`
  - [Other](/react-native-testing-library/docs/api/misc/other.md): `within`, `act`, `cleanup`
