import type { LayoutRectangle } from '../types';
import { baseSyntheticEvent } from './base';

export function buildTouchEvent() {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      changedTouches: [] as unknown[],
      identifier: 0,
      locationX: 0,
      locationY: 0,
      pageX: 0,
      pageY: 0,
      target: 0,
      timestamp: Date.now(),
      touches: [] as unknown[],
    },
    currentTarget: { measure: () => {} },
  };
}

export type TouchEvent = ReturnType<typeof buildTouchEvent>;

export function buildResponderGrantEvent() {
  return {
    ...buildTouchEvent(),
    dispatchConfig: { registrationName: 'onResponderGrant' },
  };
}

export function buildResponderReleaseEvent() {
  return {
    ...buildTouchEvent(),
    dispatchConfig: { registrationName: 'onResponderRelease' },
  };
}

export function buildFocusEvent() {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      target: 0,
    },
  };
}

export function buildBlurEvent() {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      target: 0,
    },
  };
}

export function buildAccessibilityActionEvent(actionName: string) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      actionName,
    },
  };
}

export function buildLayoutEvent(layout?: Partial<LayoutRectangle>) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      layout: {
        x: layout?.x ?? 0,
        y: layout?.y ?? 0,
        width: layout?.width ?? 0,
        height: layout?.height ?? 0,
      },
      target: 0,
    },
  };
}
