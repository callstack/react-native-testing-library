import { StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { isInstanceMounted } from '../../helpers/component-tree';
import { ErrorWithStack } from '../../helpers/errors';
import { isHostText, isHostTextInput } from '../../helpers/host-component-names';
import { getHostProps } from '../../helpers/host-props';
import { isDisabledHostText } from '../../helpers/text';
import { getEventHandlerByName, hasPressEventHandler } from '../shared/handler';
import { getPointerEventsBlocker } from '../shared/pointer-events';
import type { EventHandler } from '../shared/types';
import { getAncestorPath } from './dispatch';
import type { CreateEventInit, SyntheticEvent } from './event';
import { getEventInternals } from './event';
import type { PressabilityEventType } from './event-types';
import { createResponderEvent, type ResponderEvent } from './responder-event';

type PressabilityCallbackName = `on${Capitalize<PressabilityEventType>}`;

type PressabilityConfig = {
  [Name in PressabilityCallbackName]?: EventHandler | null;
} & {
  delayLongPress?: number | null;
  delayPressIn?: number | null;
};

export const DEFAULT_LONG_PRESS_DELAY_MS = 500;
const MIN_LONG_PRESS_DELAY_MS = 10;

type TestableResponderProps = {
  onStartShouldSetResponder?: { testOnly_pressabilityConfig?: () => PressabilityConfig };
};

const PRESSABILITY_CALLBACK_NAMES: Record<PressabilityEventType, PressabilityCallbackName> = {
  press: 'onPress',
  pressIn: 'onPressIn',
  pressOut: 'onPressOut',
  longPress: 'onLongPress',
};

export type PressabilityDispatchResult = {
  calledEventTypes: PressabilityEventType[];
};

type DispatchState = {
  firstError: { error: unknown } | null;
};

// External fact: React Native batches updates for the whole responder event, so `onPress` sees the
// state from before `onPressOut`. A callback error stops the calls. Pressability calls
// `onLongPress` from a timer, after the dispatch, so its `currentTarget` is `null`.
export async function dispatchPressabilityEvent(
  responder: TestInstance,
  eventTypes: readonly PressabilityEventType[],
  event: SyntheticEvent,
  hitTarget: TestInstance,
): Promise<PressabilityDispatchResult> {
  if (!isInstanceMounted(responder)) {
    return { calledEventTypes: [] };
  }

  const calls = eventTypes.flatMap((eventType) => {
    const callback = getPressabilityCallback(responder, eventType);
    return callback != null ? [{ eventType, callback }] : [];
  });
  if (calls.length === 0) {
    return { calledEventTypes: [] };
  }

  await callResponder(
    responder,
    calls.map(({ eventType, callback }) => ({
      callback,
      currentTarget: eventType === 'longPress' ? null : responder,
    })),
    event,
    hitTarget,
  );
  return { calledEventTypes: calls.map(({ eventType }) => eventType) };
}

// External fact: React Native batches updates for all responder events of one touch event. If a
// handler throws, it still calls the next ones, and then throws the first error.
export async function dispatchResponderEvents(
  responder: TestInstance,
  events: readonly ResponderEvent[],
  hitTarget: TestInstance,
): Promise<ResponderEvent[]> {
  if (!isInstanceMounted(responder)) {
    return [];
  }

  const calls = events.flatMap((event) => {
    const { handlerName } = getEventInternals(event).typeConfig;
    const callback = getEventHandlerByName(responder.props, handlerName);
    return callback != null ? [{ event, callback }] : [];
  });
  if (calls.length === 0) {
    return [];
  }

  const state: DispatchState = { firstError: null };
  await act(() => {
    for (const { event, callback } of calls) {
      getEventInternals(event).target = hitTarget;
      getEventInternals(event).currentTarget = responder;
      try {
        callback.call(responder, event);
      } catch (error) {
        state.firstError ??= { error };
      }

      getEventInternals(event).currentTarget = null;
    }
  });

  // External fact: `act()` skips the render of the state updates if its callback throws.
  if (state.firstError != null) {
    throw state.firstError.error;
  }

  return calls.map(({ event }) => event);
}

type ResponderCall = {
  callback: EventHandler;
  currentTarget: TestInstance | null;
};

async function callResponder(
  responder: TestInstance,
  calls: ResponderCall[],
  event: SyntheticEvent,
  hitTarget: TestInstance,
): Promise<void> {
  const state: DispatchState = { firstError: null };
  await act(() => {
    getEventInternals(event).target = hitTarget;
    for (const { callback, currentTarget } of calls) {
      getEventInternals(event).currentTarget = currentTarget;
      try {
        callback.call(responder, event);
      } catch (error) {
        state.firstError = { error };
        break;
      }
    }

    getEventInternals(event).currentTarget = null;
  });

  // External fact: `act()` skips the render of the state updates if its callback throws.
  if (state.firstError != null) {
    throw state.firstError.error;
  }
}

export function getTouchPath(target: TestInstance): TestInstance[] {
  if (getDisplayNoneBlocker(target) != null) {
    return [];
  }

  let hitTarget = target;
  while (hitTarget.parent != null && getPointerEventsBlocker(hitTarget) != null) {
    hitTarget = hitTarget.parent;
  }

  return getAncestorPath(hitTarget);
}

// External fact: a device gives a hidden view no frame, and iOS does not mount it, so no touch can
// land on it or its subtree.
export function getDisplayNoneBlocker(instance: TestInstance): TestInstance | null {
  for (let current: TestInstance | null = instance; current != null; current = current.parent) {
    if (StyleSheet.flatten(getHostProps(current).style)?.display === 'none') {
      return current;
    }
  }

  return null;
}

export type TouchResponderKind = 'pressabilityConfig' | 'pressHandlers' | 'responderHandlers';

export type TouchResponder = {
  instance: TestInstance;
  kind: TouchResponderKind;
  isCapture?: boolean;
};

export async function findTouchResponder(
  path: TestInstance[],
  init?: CreateEventInit,
): Promise<TouchResponder | null> {
  const state: DispatchState & { responder: TouchResponder | null } = {
    firstError: null,
    responder: null,
  };
  await act(() => {
    try {
      state.responder = negotiateTouchResponder(path, init);
    } catch (error) {
      state.firstError = { error };
    }
  });

  // External fact: `act()` skips the render of the state updates if its callback throws.
  if (state.firstError != null) {
    throw state.firstError.error;
  }

  return state.responder;
}

// External fact: React Native asks `onStartShouldSetResponderCapture` from the root to the hit
// target, then `onStartShouldSetResponder` back to the root. The first `true` gets the touch, and
// other truthy values do not. A disabled `Pressable` declines it. The Jest preset mocks `Text` and
// `TextInput`, so their host elements get `onPress*` props instead of responder props.
function negotiateTouchResponder(
  path: TestInstance[],
  init: CreateEventInit | undefined,
): TouchResponder | null {
  const event = createResponderEvent('startShouldSetResponder', init);
  getEventInternals(event).target = path[0];
  for (let i = path.length - 1; i >= 0; i -= 1) {
    const node = path[i];
    const handler = getEventHandlerByName(node.props, 'onStartShouldSetResponderCapture');
    if (handler != null && asksForTouch(node, handler, event)) {
      return { instance: node, kind: getTouchResponderKind(node), isCapture: true };
    }
  }

  for (const node of path) {
    // External fact: a disabled `Text` does not pass `onStartShouldSetResponder` to its host element.
    if (isDisabledHostText(node)) {
      continue;
    }

    const handler = getEventHandlerByName(node.props, 'onStartShouldSetResponder');
    if (handler == null) {
      if (claimsTouchWithoutResponder(node)) {
        return { instance: node, kind: 'pressHandlers' };
      }
    } else if (asksForTouch(node, handler, event)) {
      return { instance: node, kind: getTouchResponderKind(node) };
    }
  }

  return null;
}

function asksForTouch(node: TestInstance, handler: EventHandler, event: ResponderEvent): boolean {
  getEventInternals(event).currentTarget = node;
  const claimsTouch = handler.call(node, event);
  getEventInternals(event).currentTarget = null;
  return claimsTouch === true;
}

// External fact: the root `Svg` of `react-native-svg` has both responder handlers and `onPress` on its
// host element, and its responder handlers call `onPress`.
function getTouchResponderKind(responder: TestInstance): TouchResponderKind {
  if (getPressabilityConfig(responder) != null) {
    return 'pressabilityConfig';
  }

  const hasResponderHandler = [
    'onResponderGrant',
    'onResponderStart',
    'onResponderEnd',
    'onResponderRelease',
  ].some((handlerName) => getEventHandlerByName(responder.props, handlerName) != null);
  return !hasResponderHandler && hasPressEventHandler(responder.props)
    ? 'pressHandlers'
    : 'responderHandlers';
}

export function ensurePressabilityConfigIsAvailable(): void {
  const nodeEnv = process.env.NODE_ENV;
  if (nodeEnv !== 'test') {
    throw new ErrorWithStack(
      `Unable to press the element. The modern event system needs NODE_ENV to be "test", but it is ` +
        `"${String(nodeEnv)}". With another value, React Native doesn't expose the press callbacks of ` +
        `"Pressable" and "Touchable*" components.`,
      ensurePressabilityConfigIsAvailable,
    );
  }
}

export type PressDiagnostics = {
  displayNoneBlocker: TestInstance | null;
  skippedTargets: TestInstance[];
  capturingResponder: TestInstance | null;
};

export function getPressDiagnostics(
  instance: TestInstance,
  responder: TouchResponder | null,
): PressDiagnostics {
  const displayNoneBlocker = getDisplayNoneBlocker(instance);
  const skippedTargets: TestInstance[] = [];
  let current: TestInstance | null = instance;
  while (current != null && current !== responder?.instance) {
    if (hasPressEventHandler(current.props) || current.props.onStartShouldSetResponder) {
      skippedTargets.push(current);
    }

    current = current.parent;
  }

  if (skippedTargets.length === 0 && getTouchPath(instance).length === 0) {
    skippedTargets.push(instance);
  }

  const capturingResponder =
    responder?.isCapture && skippedTargets.length > 0 ? responder.instance : null;
  return { displayNoneBlocker, skippedTargets, capturingResponder };
}

// External fact: Pressability checks `disabled` only when the touch starts, so a `Pressable` that
// is disabled during the touch still gets `onPressOut` and `onPress`.
export function getPressabilityCallback(
  responder: TestInstance,
  eventType: PressabilityEventType,
): EventHandler | undefined {
  const callbackName = PRESSABILITY_CALLBACK_NAMES[eventType];
  const config = getPressabilityConfig(responder);
  if (config == null) {
    return isDisabledHostText(responder)
      ? undefined
      : getEventHandlerByName(responder.props, callbackName);
  }

  return config[callbackName] ?? undefined;
}

// External fact: Pressability starts the long press timer when the touch starts. By default,
// `delayPressIn` is a part of the 500 ms, but it adds to a custom `delayLongPress`.
export function getLongPressThreshold(responder: TestInstance): number {
  const config = getPressabilityConfig(responder);
  const delayPressIn = Math.max(0, config?.delayPressIn ?? 0);
  const delayLongPress = Math.max(
    MIN_LONG_PRESS_DELAY_MS,
    config?.delayLongPress ?? DEFAULT_LONG_PRESS_DELAY_MS - delayPressIn,
  );
  return delayPressIn + delayLongPress;
}

// External fact: Pressability exposes its config in `testOnly_pressabilityConfig` only when
// `NODE_ENV` is `test`, which Jest sets by default.
function getPressabilityConfig(instance: TestInstance): PressabilityConfig | null {
  const props: TestableResponderProps = instance.props;
  return props.onStartShouldSetResponder?.testOnly_pressabilityConfig?.() ?? null;
}

// External fact: on a device, the Pressability config of `TextInput` has no `disabled`, so it
// always claims the touch. On iOS, `editable={false}` only stops it from getting focus. On Android,
// the touch goes to its ancestors. A `Text` is pressable only with `onPress` or `onLongPress`, so
// `onPressIn` and `onPressOut` alone do not claim the touch.
function claimsTouchWithoutResponder(instance: TestInstance): boolean {
  if (isHostTextInput(instance)) {
    return true;
  }

  if (isHostText(instance)) {
    return (
      getEventHandlerByName(instance.props, 'onPress') != null ||
      getEventHandlerByName(instance.props, 'onLongPress') != null
    );
  }

  return hasPressEventHandler(instance.props);
}
