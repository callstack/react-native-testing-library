/** `RefObject` type from React 19. */
export type RefObject<T> = {
  current: T;
};

export interface Point {
  y: number;
  x: number;
}

/**
 * Size of an element.
 */
export interface Size {
  height: number;
  width: number;
}

export interface TextRange {
  start: number;
  end: number;
}

// Ref: https://github.com/microsoft/TypeScript/issues/29729#issuecomment-567871939
// Keeps the autocomplete for `T`, but accepts any string.
export type StringWithAutocomplete<T> = T | (string & {});
