# Event Payloads

The builders in `src/events/builders/` make the event objects that `fireEvent` and `userEvent` pass to handlers. The payloads match what React Native sends on a device.

## Rules

- `baseSyntheticEvent()` adds the [standard React event methods](https://react.dev/reference/react-dom/components/common#react-event-object-methods), with the values seen in the React Native runtime.
- `buildLayoutEvent()` uses `0` for a value that is missing or `undefined`, so a test gives only the values that it needs.
- `mergeEventProps()` merges custom props into a built event. It merges nested objects and replaces other values, arrays included. It changes and returns the event that it receives.

## Observed values

These `nativeEvent` values come from real devices. Update them when you check a builder on a device.

### `buildTouchEvent()`

- iOS: `{"changedTouches": [[Circular]], "identifier": 1, "locationX": 253, "locationY": 30.333328247070312, "pageX": 273, "pageY": 141.3333282470703, "target": 75, "timestamp": 875928682.0450834, "touches": [[Circular]]}`
- Android: `{"changedTouches": [[Circular]], "identifier": 0, "locationX": 160, "locationY": 40.3636360168457, "pageX": 180, "pageY": 140.36363220214844, "target": 53, "targetSurface": -1, "timestamp": 10290805, "touches": [[Circular]]}`

### `buildFocusEvent()`

- iOS: `{"eventCount": 0, "target": 75, "text": ""}`
- Android: `{"target": 53}`

### `buildBlurEvent()`

- iOS: `{"eventCount": 0, "target": 75, "text": ""}`
- Android: `{"target": 53}`

### `buildAccessibilityActionEvent()`

- `{"actionName": "increment"}`

### `buildScrollEvent()`

- iOS: `{"contentInset": {"bottom": 0, "left": 0, "right": 0, "top": 0}, "contentOffset": {"x": 0, "y": 5.333333333333333}, "contentSize": {"height": 1676.6666259765625, "width": 390}, "layoutMeasurement": {"height": 753, "width": 390}, "zoomScale": 1}`
- Android: `{"contentInset": {"bottom": 0, "left": 0, "right": 0, "top": 0}, "contentOffset": {"x": 0, "y": 31.619047164916992}, "contentSize": {"height": 1624.761962890625, "width": 411.4285583496094}, "layoutMeasurement": {"height": 785.5238037109375, "width": 411.4285583496094}, "responderIgnoreScroll": true, "target": 139, "velocity": {"x": -1.3633992671966553, "y": -1.3633992671966553}}`

### `buildTextChangeEvent()`

- iOS: `{"eventCount": 4, "target": 75, "text": "Test"}`
- Android: `{"eventCount": 6, "target": 53, "text": "Tes"}`

### `buildKeyPressEvent()`

- iOS: `{"eventCount": 3, "key": "a", "target": 75}`
- Android: `{"key": "a"}`

### `buildSubmitEditingEvent()`

- iOS: `{"eventCount": 4, "target": 75, "text": "Test"}`
- Android: `{"target": 53, "text": "Test"}`

### `buildEndEditingEvent()`

- iOS: `{"eventCount": 4, "target": 75, "text": "Test"}`
- Android: `{"target": 53, "text": "Test"}`

### `buildTextSelectionChangeEvent()`

- iOS: `{"selection": {"end": 4, "start": 4}, "target": 75}`
- Android: `{"selection": {"end": 4, "start": 4}}`

### `buildContentSizeChangeEvent()`

- iOS: `{"contentSize": {"height": 21.666666666666668, "width": 11.666666666666666}, "target": 75}`
- Android: `{"contentSize": {"height": 61.45454406738281, "width": 352.7272644042969}, "target": 53}`
