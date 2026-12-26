# Accessibility Model

RNTL queries and matchers see the tree the way a screen reader would. The rules live in `src/helpers/accessibility.ts`. `*ByRole`, hiding of inaccessible elements, and the accessibility matchers all build on them.

## Key concepts

- **Hidden elements.** Some props and styles hide an element and its subtree from screen readers, for example `aria-hidden`, `display: 'none'`, or a modal sibling. Queries skip hidden elements by default (`includeHiddenElements` changes this).
- **Accessibility elements.** Only some elements are focusable by a screen reader: those with `accessible`, plus a few host components by default. `*ByRole` matches only these.
- **Role.** Comes from `role` or `accessibilityRole`. Host `Text` defaults to `text`.
- **Accessible name.** Comes from a label (`aria-labelledby`, `aria-label`, …) or, if there isn't one, from the element's text content.
- **State and value.** Disabled, checked, selected, busy, expanded, and value. Each has a `computeAria*()` function.

## Guidelines

- **Follow React Native.** Rules should match RN's documented behavior on iOS and Android. [Platform rules](#platform-rules) links to the RN docs and source. Keep those links, and note when platforms differ.
- **`aria-*` props win** over the older `accessibilityState`, `accessibilityValue` and `accessibilityLabel` props. Support both forms and test both.
- **Use the helpers.** Read accessibility info only through the functions in `src/helpers/accessibility.ts`, not from props directly. This keeps queries and matchers in agreement.
- **Changes are broad.** A rule change affects many queries and matchers at once. Run the full test suite.

## State and role details

- **Default role:** only host `Text` has one (`text`). Other elements without an explicit role get `none`.
- **Duplicate roles:** `Role` (ARIA) and `AccessibilityRole` overlap. `normalizeRole()` uses the ARIA name where possible, for example `img` for `image`.
- **`Text`:** `disabled` wins over `aria-disabled` and `accessibilityState`. The Jest preset mocks `Text`, so its host element gets these props unchanged.
- **`TextInput`:** `readOnly` wins over `editable`. The Jest preset mocks `TextInput`, so its host element gets both props unchanged.
- **`Switch`:** on iOS, it passes `disabled` to its host element instead of `accessibilityState`.
- **Wiki:** [busy](https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#busy-state), [checked](https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#checked-state), [disabled](https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#disabled-state), [expanded](https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#expanded-state) and [selected](https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#selected-state) state.

## Platform rules

| Rule                                                                                 | Platform   | Source                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `aria-hidden` hides the element                                                      | Both       | [Docs](https://reactnative.dev/docs/accessibility#aria-hidden)                                                                                                |
| `accessibilityElementsHidden` hides the element                                      | iOS        | [Docs](https://reactnative.dev/docs/accessibility#accessibilityelementshidden-ios)                                                                            |
| `importantForAccessibility="no-hide-descendants"` hides the element                  | Android    | [Docs](https://reactnative.dev/docs/accessibility#importantforaccessibility-android)                                                                          |
| `accessibilityViewIsModal` or `aria-modal` hides the siblings                        | iOS        | [Docs](https://reactnative.dev/docs/accessibility#accessibilityviewismodal-ios)                                                                               |
| `opacity: 0` does **not** hide the element                                           | iOS        | Observed                                                                                                                                                      |
| `alt` makes an `Image` accessible and gives it a label                               | iOS source | [Source](https://github.com/facebook/react-native/blob/8dabed60f456e76a9e53273b601446f34de41fb5/packages/react-native/Libraries/Image/Image.ios.js#L172-L173) |
| Host `Image` has the "image" role only on Android, so RNTL requires an explicit role | Android    | Observed                                                                                                                                                      |
