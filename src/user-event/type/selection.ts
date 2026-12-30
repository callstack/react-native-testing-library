import type { TextRange } from '../../types';
import { getCharacterEnd, getCharacterStart } from './characters';

export type SelectionOption = 'all' | { start: number; end?: number };

export function resolveSelection(text: string, option?: SelectionOption): TextRange {
  if (option === undefined) {
    return { start: text.length, end: text.length };
  }

  if (option === 'all') {
    return { start: 0, end: text.length };
  }

  const start = clamp(option.start, 0, text.length);
  if (option.end === undefined || option.end <= start) {
    return createCursor(text, start);
  }

  const end = clamp(option.end, start, text.length);
  return { start: getCharacterStart(text, start), end: getCharacterEnd(text, end) };
}

// External fact: when an app changes the text, iOS replaces the selection with a cursor, and keeps
// the distance of the selection start from the end of the text.
// https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/React/Fabric/Mounting/ComponentViews/TextInput/RCTTextInputComponentView.mm#L851-L878
export function updateSelection(
  selection: TextRange,
  previousText: string,
  text: string,
): TextRange {
  if (text === previousText) {
    return selection;
  }

  const distanceFromEnd = previousText.length - selection.start;
  return createCursor(text, clamp(text.length - distanceFromEnd, 0, text.length));
}

function createCursor(text: string, index: number): TextRange {
  const cursor = getCharacterStart(text, index);
  return { start: cursor, end: cursor };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
