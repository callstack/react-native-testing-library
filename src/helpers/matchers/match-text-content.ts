import type { TestInstance } from 'test-renderer';

import type { TextMatch, TextMatchOptions } from '../../matches';
import { matches } from '../../matches';
import { getTextContent } from '../text-content';

export function matchTextContent(
  instance: TestInstance,
  text: TextMatch,
  options: TextMatchOptions = {},
) {
  const textContent = getTextContent(instance);
  const { exact, normalizer } = options;
  return matches(text, textContent, normalizer, exact);
}
