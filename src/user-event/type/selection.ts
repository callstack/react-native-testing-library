import type { TextRange } from '../../types';

export type SelectionOption = 'all' | { start: number; end?: number };

export function resolveSelection(text: string, option?: SelectionOption): TextRange {
  if (option === undefined) {
    return { start: text.length, end: text.length };
  }

  if (option === 'all') {
    return { start: 0, end: text.length };
  }

  const start = clamp(option.start, 0, text.length);
  const end = clamp(option.end ?? start, start, text.length);
  return { start, end };
}

// External fact: when an app changes the text, iOS keeps the distance of the cursor from the end.
// https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/React/Fabric/Mounting/ComponentViews/TextInput/RCTTextInputComponentView.mm#L868-L876
export function keepDistanceFromEnd(
  selection: TextRange,
  previousText: string,
  text: string,
): TextRange {
  const offset = text.length - previousText.length;
  return {
    start: clamp(selection.start + offset, 0, text.length),
    end: clamp(selection.end + offset, 0, text.length),
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
