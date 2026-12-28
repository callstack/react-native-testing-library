import type { TestInstance } from 'test-renderer';

import { isHostText } from './host-component-names';
import { getHostProps } from './host-props';

// External fact: React Native's `Text` prefers `disabled` over `aria-disabled` and
// `accessibilityState`. The Jest preset mocks `Text`, so its host element gets these props
// unchanged.
export function isDisabledHostText(instance: TestInstance): boolean {
  if (!isHostText(instance)) {
    return false;
  }

  const props = getHostProps(instance);
  return (props.disabled ?? props['aria-disabled'] ?? props.accessibilityState?.disabled) === true;
}
