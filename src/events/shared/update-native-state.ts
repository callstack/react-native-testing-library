import type { TestInstance } from 'test-renderer';

import { isHostScrollView } from '../../helpers/host-component-names';
import { isObject } from '../../helpers/object';
import { isEditableTextInput } from '../../helpers/text-input';
import type { Point, Size } from '../../types';
import { isScrollEventType } from './event-types';
import { nativeState } from './native-state';
import type { EventProps } from './types';

export function updateNativeStateFromEvent(
  instance: TestInstance,
  unprefixedEventType: string,
  value: unknown,
): boolean {
  if (
    unprefixedEventType === 'changeText' &&
    typeof value === 'string' &&
    isEditableTextInput(instance)
  ) {
    nativeState.valueForInstance.set(instance, value);
    return true;
  }

  if (unprefixedEventType === 'change' && isEditableTextInput(instance)) {
    const text = tryGetText(value);
    if (text != null) {
      nativeState.valueForInstance.set(instance, text);
      return true;
    }
  }

  if (isScrollEventType(unprefixedEventType) && isHostScrollView(instance)) {
    const contentOffset = tryGetContentOffset(value);
    if (contentOffset) {
      nativeState.contentOffsetForInstance.set(instance, contentOffset);
      return true;
    }
  }

  if (unprefixedEventType === 'layout' && isHostScrollView(instance)) {
    const layoutSize = tryGetLayoutSize(value);
    if (layoutSize) {
      nativeState.layoutSizeForInstance.set(instance, layoutSize);
      return true;
    }
  }

  return false;
}

export function getNativeStateEventProps(
  instance: TestInstance,
  eventType: string,
): EventProps | undefined {
  if (isScrollEventType(eventType) && isHostScrollView(instance)) {
    const layoutSize = nativeState.layoutSizeForInstance.get(instance);
    return layoutSize ? { layoutMeasurement: { ...layoutSize } } : undefined;
  }

  return undefined;
}

function tryGetText(event: unknown): string | null {
  try {
    const nativeEvent = getNativeEvent(event);
    if (typeof nativeEvent?.text === 'string') {
      return nativeEvent.text;
    }
  } catch {
    // Do nothing
  }

  return null;
}

function tryGetContentOffset(event: unknown): Point | null {
  try {
    const contentOffset = getNativeEventField(event, 'contentOffset');
    const x = contentOffset?.x;
    const y = contentOffset?.y;

    if (typeof x === 'number' || typeof y === 'number') {
      return {
        x: toFiniteNumber(x),
        y: toFiniteNumber(y),
      };
    }
  } catch {
    // Do nothing
  }

  return null;
}

function tryGetLayoutSize(event: unknown): Size | null {
  try {
    const layout = getNativeEventField(event, 'layout');
    const width = layout?.width;
    const height = layout?.height;

    if (typeof width === 'number' || typeof height === 'number') {
      return {
        width: toFiniteNumber(width),
        height: toFiniteNumber(height),
      };
    }
  } catch {
    // Do nothing
  }

  return null;
}

function getNativeEventField(event: unknown, name: string) {
  const field = getNativeEvent(event)?.[name];
  return isObject(field) ? field : undefined;
}

function getNativeEvent(event: unknown) {
  const nativeEvent = isObject(event) ? event.nativeEvent : undefined;
  return isObject(nativeEvent) ? nativeEvent : undefined;
}

function toFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
