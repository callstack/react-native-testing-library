import type { Size, TextRange } from '../../types';
import { baseSyntheticEvent } from './base';

export function buildTextChangeEvent(text: string, { start, end }: TextRange) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0, eventCount: 0, selection: { start, end } },
  };
}

export function buildKeyPressEvent(key: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { key },
  };
}

export function buildSubmitEditingEvent(text: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0 },
  };
}

export function buildEndEditingEvent(text: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { text, target: 0 },
  };
}

export function buildTextSelectionChangeEvent({ start, end }: TextRange) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { selection: { start, end } },
  };
}

export function buildContentSizeChangeEvent({ width, height }: Size) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: { contentSize: { width, height }, target: 0 },
  };
}
