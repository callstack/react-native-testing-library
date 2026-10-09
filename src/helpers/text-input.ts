import type { TestInstance } from 'test-renderer';

import { nativeState } from '../events/shared/native-state';
import { isHostTextInput } from './host-component-names';
import { getTextInputHostProps } from './host-props';

export function isEditableTextInput(instance: TestInstance) {
  if (!isHostTextInput(instance)) {
    return false;
  }

  // External fact: React Native's `TextInput` prefers `readOnly` over `editable`. The Jest preset mocks
  // `TextInput`, so its host element gets both props unchanged.
  const props = getTextInputHostProps(instance);
  return props.readOnly !== undefined ? !props.readOnly : props.editable !== false;
}

export function getTextInputValue(instance: TestInstance) {
  if (!isHostTextInput(instance)) {
    throw new Error(`Element is not a "TextInput", but it has type "${instance.type}".`);
  }

  const props = getTextInputHostProps(instance);
  return props.value ?? nativeState.valueForInstance.get(instance) ?? props.defaultValue ?? '';
}
