import { stripVTControlCharacters } from 'node:util';

// Vitest prints `[Error: message]` for a thrown error. The snapshots in this repository have the
// format of Jest: the message in quotes, without colors.
export default {
  test: (value: unknown) =>
    (value instanceof Error && !('toJSON' in value)) ||
    (typeof value === 'string' && value !== stripVTControlCharacters(value)),
  serialize(value: unknown) {
    const text = value instanceof Error ? value.message : String(value);
    return `"${stripVTControlCharacters(text)}"`;
  },
};
