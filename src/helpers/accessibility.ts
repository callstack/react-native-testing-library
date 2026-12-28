import type { AccessibilityState, AccessibilityValue } from 'react-native';
import { Platform, StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { getContainerInstance, getInstanceSiblings, isTestInstance } from './component-tree';
import { isHostImage, isHostSwitch, isHostText, isHostTextInput } from './host-component-names';
import { getHostProps, getSwitchHostProps, getTextInputHostProps } from './host-props';
import { getTextContent } from './text-content';
import { isEditableTextInput } from './text-input';

type IsInaccessibleOptions = {
  cache?: WeakMap<TestInstance, boolean>;
};

export const accessibilityStateKeys: (keyof AccessibilityState)[] = [
  'disabled',
  'selected',
  'checked',
  'busy',
  'expanded',
];

export const accessibilityValueKeys: (keyof AccessibilityValue)[] = ['min', 'max', 'now', 'text'];

export function isHiddenFromAccessibility(
  instance: TestInstance | null,
  { cache }: IsInaccessibleOptions = {},
): boolean {
  if (instance == null) {
    return true;
  }

  let current: TestInstance | null = instance;
  while (current) {
    let isCurrentSubtreeInaccessible = cache?.get(current);

    if (isCurrentSubtreeInaccessible === undefined) {
      isCurrentSubtreeInaccessible = isSubtreeInaccessible(current);
      cache?.set(current, isCurrentSubtreeInaccessible);
    }

    if (isCurrentSubtreeInaccessible) {
      return true;
    }

    current = current.parent;
  }

  return false;
}

/** RTL-compatibility alias for `isHiddenFromAccessibility` */
export const isInaccessible = isHiddenFromAccessibility;

function isSubtreeInaccessible(instance: TestInstance): boolean {
  const props = getHostProps(instance);

  // Ref: https://reactnative.dev/docs/accessibility#aria-hidden
  if (props['aria-hidden']) {
    return true;
  }

  // Ref: https://reactnative.dev/docs/accessibility#accessibilityelementshidden-ios
  const isHiddenOnIos = props.accessibilityElementsHidden;
  // Ref: https://reactnative.dev/docs/accessibility#importantforaccessibility-android
  const isHiddenOnAndroid = props.importantForAccessibility === 'no-hide-descendants';
  if (isHiddenOnIos || isHiddenOnAndroid) {
    return true;
  }

  // External fact: iOS does not hide elements with `opacity: 0` from assistive technologies.
  if (StyleSheet.flatten(props.style)?.display === 'none') return true;

  // Ref: https://reactnative.dev/docs/accessibility#accessibilityviewismodal-ios
  const hostSiblings = getInstanceSiblings(instance);
  if (hostSiblings.some((sibling) => computeAriaModal(sibling))) {
    return true;
  }

  return false;
}

export function isAccessibilityElement(instance: TestInstance | null): boolean {
  if (instance == null) {
    return false;
  }

  const props = getHostProps(instance);

  // Ref: https://github.com/facebook/react-native/blob/8dabed60f456e76a9e53273b601446f34de41fb5/packages/react-native/Libraries/Image/Image.ios.js#L172
  if (isHostImage(instance) && props.alt !== undefined) {
    return true;
  }

  // Ref: https://github.com/callstack/react-native-testing-library/issues/1963
  // Unmocked RN `Text` sets `accessible={false}` on Android.
  if (Platform.OS === 'android' && isHostText(instance)) {
    return true;
  }

  if (props.accessible !== undefined) {
    return props.accessible;
  }

  return isHostText(instance) || isHostTextInput(instance) || isHostSwitch(instance);
}

export function getRole(instance: TestInstance): string {
  const props = getHostProps(instance);
  const explicitRole = props.role ?? props.accessibilityRole;
  if (explicitRole) {
    return normalizeRole(explicitRole);
  }

  if (isHostText(instance)) {
    return 'text';
  }

  // External fact: screen readers report the "image" role of a host `Image` on Android, but not on iOS.
  return 'none';
}

export function normalizeRole(role: string): string {
  if (role === 'image') {
    return 'img';
  }

  return role;
}

export function computeAriaModal(instance: TestInstance): boolean | undefined {
  const props = getHostProps(instance);
  return props['aria-modal'] ?? props.accessibilityViewIsModal;
}

export function computeAriaLabel(instance: TestInstance): string | undefined {
  const labelElementIds = getAriaLabelledByIds(instance);
  if (labelElementIds.length > 0) {
    const container = getContainerInstance(instance);
    const labelTexts = labelElementIds
      .map((labelElementId) => {
        const labelInstance = container.queryAll(
          (node) => isTestInstance(node) && node.props.nativeID === labelElementId,
        );

        return labelInstance.length > 0 ? getTextContent(labelInstance[0]) : undefined;
      })
      .filter((labelText): labelText is string => labelText !== undefined);

    if (labelTexts.length > 0) {
      return labelTexts.join(' ').trim().replaceAll(/\s+/g, ' ');
    }
  }

  const props = getHostProps(instance);
  const explicitLabel = props['aria-label'] ?? props.accessibilityLabel;
  if (explicitLabel) {
    return explicitLabel;
  }

  // Ref: https://github.com/facebook/react-native/blob/8dabed60f456e76a9e53273b601446f34de41fb5/packages/react-native/Libraries/Image/Image.ios.js#L173
  if (isHostImage(instance) && props.alt) {
    return props.alt;
  }

  return undefined;
}

function getAriaLabelledByIds(instance: TestInstance): string[] {
  const props = getHostProps(instance);
  const ariaLabelledBy = props['aria-labelledby'];
  if (typeof ariaLabelledBy === 'string') {
    // External fact: React Native splits `aria-labelledby` on commas, but `TextInput` and `Image` pass
    // it to the native view as one ID. If we split it there, tests find a label that devices do not.
    const isSingleId = isHostTextInput(instance) || isHostImage(instance);
    return isSingleId ? [ariaLabelledBy] : ariaLabelledBy.split(/\s*,\s*/g);
  }

  const accessibilityLabelledBy = props.accessibilityLabelledBy;
  if (Array.isArray(accessibilityLabelledBy)) {
    return accessibilityLabelledBy;
  }

  if (typeof accessibilityLabelledBy === 'string') {
    return [accessibilityLabelledBy];
  }

  return [];
}

// Ref: https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#busy-state
export function computeAriaBusy(instance: TestInstance): boolean {
  const props = getHostProps(instance);
  return props['aria-busy'] ?? props.accessibilityState?.busy ?? false;
}

// Ref: https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#checked-state
export function computeAriaChecked(instance: TestInstance): AccessibilityState['checked'] {
  if (isHostSwitch(instance)) {
    return getSwitchHostProps(instance).value;
  }

  const props = getHostProps(instance);
  const role = getRole(instance);
  if (!rolesSupportingCheckedState.has(role)) {
    return undefined;
  }

  return props['aria-checked'] ?? props.accessibilityState?.checked;
}

// Ref: https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#disabled-state
export function computeAriaDisabled(instance: TestInstance): boolean {
  if (isHostTextInput(instance) && !isEditableTextInput(instance)) {
    return true;
  }

  const props = getHostProps(instance);

  // External fact: React Native's `Text` prefers `disabled` over `aria-disabled` and `accessibilityState`.
  // The Jest preset mocks `Text`, so its host element gets these props unchanged.
  if (isHostText(instance)) {
    return (
      (props.disabled ?? props['aria-disabled'] ?? props.accessibilityState?.disabled) === true
    );
  }

  // External fact: on iOS, `Switch` passes `disabled` to its host element instead of `accessibilityState`.
  if (isHostSwitch(instance) && props.disabled === true) {
    return true;
  }

  return props['aria-disabled'] ?? props.accessibilityState?.disabled ?? false;
}

// Ref: https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#expanded-state
export function computeAriaExpanded(instance: TestInstance): boolean | undefined {
  const props = getHostProps(instance);
  return props['aria-expanded'] ?? props.accessibilityState?.expanded;
}

// Ref: https://github.com/callstack/react-native-testing-library/wiki/Accessibility:-State#selected-state
export function computeAriaSelected(instance: TestInstance): boolean {
  const props = getHostProps(instance);
  return props['aria-selected'] ?? props.accessibilityState?.selected ?? false;
}

export function computeAriaValue(instance: TestInstance): AccessibilityValue {
  const {
    accessibilityValue,
    'aria-valuemax': ariaValueMax,
    'aria-valuemin': ariaValueMin,
    'aria-valuenow': ariaValueNow,
    'aria-valuetext': ariaValueText,
  } = getHostProps(instance);

  return {
    max: ariaValueMax ?? accessibilityValue?.max,
    min: ariaValueMin ?? accessibilityValue?.min,
    now: ariaValueNow ?? accessibilityValue?.now,
    text: ariaValueText ?? accessibilityValue?.text,
  };
}

type ComputeAccessibleNameOptions = {
  root?: boolean;
};

type AccessibleNamePart = {
  text: string;
  isInlineText: boolean;
};

export function computeAccessibleName(
  instance: TestInstance,
  options?: ComputeAccessibleNameOptions,
): string | undefined {
  const label = computeAriaLabel(instance);
  if (label) {
    return label;
  }

  const props = getTextInputHostProps(instance);
  if (isHostTextInput(instance) && props.placeholder && options?.root !== false) {
    return props.placeholder;
  }

  const parts: AccessibleNamePart[] = [];
  for (const child of instance.children) {
    if (typeof child === 'string') {
      if (child) {
        parts.push({ text: child, isInlineText: true });
      }
    } else {
      const childLabel = computeAccessibleName(child, { root: false });
      if (childLabel) {
        parts.push({ text: childLabel, isInlineText: isHostText(child) });
      }
    }
  }

  return joinAccessibleNameParts(parts, { inline: isHostText(instance) });
}

function joinAccessibleNameParts(
  parts: AccessibleNamePart[],
  options: { inline: boolean },
): string {
  return parts.reduce((accessibleName, part, index) => {
    if (index === 0) {
      return part.text;
    }

    const previousPart = parts[index - 1];
    const separator = options.inline && previousPart.isInlineText && part.isInlineText ? '' : ' ';
    return `${accessibleName}${separator}${part.text}`;
  }, '');
}

export const rolesSupportingCheckedState = new Set(['checkbox', 'radio', 'switch']);
