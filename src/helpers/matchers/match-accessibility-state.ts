import type { TestInstance } from 'test-renderer';

import {
  computeAriaBusy,
  computeAriaChecked,
  computeAriaDisabled,
  computeAriaExpanded,
  computeAriaSelected,
} from '../accessibility';

// Ref: https://github.com/callstack/react-native-testing-library/issues/1351
// Same as `AccessibilityState` from `react-native`. Declared again because of problems with the
// migration from `@types/react-native` to the types in `react-native`.
export interface AccessibilityStateMatcher {
  disabled?: boolean;
  selected?: boolean;
  checked?: boolean | 'mixed';
  busy?: boolean;
  expanded?: boolean;
}

export function matchAccessibilityState(
  instance: TestInstance,
  matcher: AccessibilityStateMatcher,
) {
  if (matcher.busy !== undefined && matcher.busy !== computeAriaBusy(instance)) {
    return false;
  }
  if (matcher.checked !== undefined && matcher.checked !== computeAriaChecked(instance)) {
    return false;
  }
  if (matcher.disabled !== undefined && matcher.disabled !== computeAriaDisabled(instance)) {
    return false;
  }
  if (matcher.expanded !== undefined && matcher.expanded !== computeAriaExpanded(instance)) {
    return false;
  }
  if (matcher.selected !== undefined && matcher.selected !== computeAriaSelected(instance)) {
    return false;
  }

  return true;
}
