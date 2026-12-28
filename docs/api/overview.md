# API Overview

React Native Testing Library consists of following APIs:

- [`render` function](./render.md) - render your UI components for testing purposes
- [`screen` object](./screen.md) - access rendered UI:
  - [Queries](./queries.md) - find relevant components by various predicates: role, text, test ids, etc
  - Lifecycle methods: [`rerender`](./screen.md#rerender), [`unmount`](./screen.md#unmount)
  - Helpers: [`debug`](./screen.md#debug), [`toJSON`](./screen.md#tojson), [`root`](./screen.md#root)
- [Jest matchers](./jest-matchers.md) - validate assumptions about your UI
- [User Event](./user-event.md) - simulate common user interactions like [`press`](./user-event.md#press) or [`type`](./user-event.md#type) in a realistic way
  - [User Event (modern)](./user-event-modern.md) - the same API in the modern event system
- [Fire Event](./fire-event.md) - simulate any component event in a simplified way
  - [Fire Event (modern)](./fire-event-modern.md) - `fireEvent` in the modern event system, with a different signature
  - [`UNSAFE_invokeHandler`](./fire-event.md#unsafe-invoke-handler) - call a handler prop directly, for callbacks that no event reaches
- [Event Systems](./event-systems.md) - the legacy and modern event systems of User Event and Fire Event, and how to switch to the modern one
- Misc APIs:
  - [`renderHook` function](./render-hook.md) - render hooks for testing
  - [Async utils](./async-utilities.md): `findBy*` queries, `waitFor`, `waitForElementToBeRemoved`
  - [Configuration](./configuration.md): `configure`, `resetToDefaults`
  - [Accessibility](./accessibility.md): accessible name, `isHiddenFromAccessibility`
  - [Other](./other-helpers.md): `within`, `act`, `cleanup`
