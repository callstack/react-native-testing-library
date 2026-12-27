import type { Size } from '../../types';

export function estimateTextContentSize(text: string): Size {
  const lines = text.split('\n');
  const maxLineLength = Math.max(...lines.map((line) => line.length));

  return {
    width: maxLineLength * 5,
    height: lines.length * 16,
  };
}
