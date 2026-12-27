import type { TextMatch } from '../../matches';

export function matchStringProp(prop: string | undefined, matcher: TextMatch): boolean {
  if (!prop) {
    return false;
  }

  if (typeof matcher === 'string') {
    return prop === matcher;
  }

  return prop.match(matcher) != null;
}
