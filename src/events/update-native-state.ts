import type { TestInstance } from 'test-renderer';

import { isHostScrollView } from '../helpers/host-component-names';
import { isObject } from '../helpers/object';
import { isEditableTextInput } from '../helpers/text-input';
import type { Point, Size } from '../types';
import { nativeState } from './native-state';

const SCROLL_EVENTS = [
  'scroll',
  'scrollBeginDrag',
  'scrollEndDrag',
  'momentumScrollBegin',
  'momentumScrollEnd',
];

/**
 * Updates native state the way a device would have before emitting the event.
 * Expects event type without the `on*` prefix (see `normalizeEventType`).
 *
 * @returns `true` if native state was updated.
 */
export function updateNativeStateFromEvent(
  instance: TestInstance,
  eventType: string,
  value: unknown,
): boolean {
  if (eventType === 'changeText' && typeof value === 'string' && isEditableTextInput(instance)) {
    nativeState.valueForInstance.set(instance, value);
    return true;
  }

  if (SCROLL_EVENTS.includes(eventType) && isHostScrollView(instance)) {
    const contentOffset = tryGetContentOffset(value);
    if (contentOffset) {
      nativeState.contentOffsetForInstance.set(instance, contentOffset);
      return true;
    }
  }

  if (eventType === 'layout') {
    const layoutSize = tryGetLayoutSize(value);
    if (layoutSize) {
      nativeState.layoutSizeForInstance.set(instance, layoutSize);
      return true;
    }
  }

  return false;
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
  const nativeEvent = isObject(event) ? event.nativeEvent : undefined;
  const field = isObject(nativeEvent) ? nativeEvent[name] : undefined;
  return isObject(field) ? field : undefined;
}

function toFiniteNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
