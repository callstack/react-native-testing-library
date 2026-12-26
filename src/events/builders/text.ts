import type { Size, TextRange } from '../../types';
import { baseSyntheticEvent } from './base';

// External fact: `nativeEvent` observed on devices.
// iOS: {"eventCount": 4, "target": 75, "text": "Test"}
// Android: {"eventCount": 6, "target": 53, "text": "Tes"}
// Since React Native 0.85, `selection` is also present on all platforms.
export function buildTextChangeEvent(text: string, { start, end }: TextRange) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0, eventCount: 0, selection: { start, end } },
  };
}

// External fact: `nativeEvent` observed on devices.
// iOS: {"eventCount": 3, "key": "a", "target": 75}
// Android: {"key": "a"}
export function buildKeyPressEvent(key: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { key },
  };
}

// External fact: `nativeEvent` observed on devices.
// iOS: {"eventCount": 4, "target": 75, "text": "Test"}
// Android: {"target": 53, "text": "Test"}
export function buildSubmitEditingEvent(text: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0 },
  };
}

// External fact: `nativeEvent` observed on devices.
// iOS: {"eventCount": 4, "target": 75, "text": "Test"}
// Android: {"target": 53, "text": "Test"}
export function buildEndEditingEvent(text: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0 },
  };
}

// External fact: `nativeEvent` observed on devices.
// iOS: {"selection": {"end": 4, "start": 4}, "target": 75}
// Android: {"selection": {"end": 4, "start": 4}}
export function buildTextSelectionChangeEvent({ start, end }: TextRange) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { selection: { start, end } },
  };
}

// External fact: `nativeEvent` observed on devices.
// iOS: {"contentSize": {"height": 21.666666666666668, "width": 11.666666666666666}, "target": 75}
// Android: {"contentSize": {"height": 61.45454406738281, "width": 352.7272644042969}, "target": 53}
export function buildContentSizeChangeEvent({ width, height }: Size) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { contentSize: { width, height }, target: 0 },
  };
}
