import { mergeEventProps } from '../shared/merge';
import { buildTouchNativeEvent } from '../shared/payloads';
import type { NativeEventPayload } from './event';

// External fact: a device sends the fields of the changed touch and the touch arrays
// (`touchEventPayload()` in `TouchEventEmitter.cpp`). `touches` has the touch only while it is
// active. On the New Architecture, `timestamp` uses the clock of `performance.now()`.
export function buildTouchPayload(
  isActive: boolean,
  init: NativeEventPayload | undefined,
): NativeEventPayload {
  const nativeEvent: NativeEventPayload = mergeEventProps(
    buildTouchNativeEvent(),
    { timestamp: performance.now() },
    init,
  );

  const touch = { ...nativeEvent };
  delete touch.changedTouches;
  delete touch.touches;
  if (init == null || !Object.hasOwn(init, 'changedTouches')) {
    nativeEvent.changedTouches = [{ ...touch }];
  }
  if (init == null || !Object.hasOwn(init, 'touches')) {
    nativeEvent.touches = isActive ? [{ ...touch }] : [];
  }

  return nativeEvent;
}
