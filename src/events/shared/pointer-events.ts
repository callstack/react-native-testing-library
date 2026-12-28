import { StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { getHostProps } from '../../helpers/host-props';

export function isPointerEventEnabled(instance: TestInstance): boolean {
  return getPointerEventsBlocker(instance) == null;
}

// Ref: https://reactnative.dev/docs/view#pointerevents
export function getPointerEventsBlocker(instance: TestInstance): TestInstance | null {
  return findPointerEventsBlocker(instance, false);
}

function findPointerEventsBlocker(instance: TestInstance, isParent: boolean): TestInstance | null {
  const props = getHostProps(instance);
  const pointerEvents = props.pointerEvents ?? StyleSheet.flatten(props.style)?.pointerEvents;

  const parentCondition = isParent ? pointerEvents === 'box-only' : pointerEvents === 'box-none';

  if (pointerEvents === 'none' || parentCondition) {
    return instance;
  }

  if (!instance.parent) {
    return null;
  }

  return findPointerEventsBlocker(instance.parent, true);
}
