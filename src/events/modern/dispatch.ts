import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { isInstanceMounted } from '../../helpers/component-tree';
import { getEventHandlerByName } from '../shared/handler';
import type { EventPhase } from './event';
import { getEventInternals, SyntheticEvent } from './event';
import type { BubblingEventTypeConfig, DirectEventTypeConfig } from './event-types';

export async function dispatchEvent(
  target: TestInstance,
  event: SyntheticEvent,
  options?: DispatchOptions,
): Promise<boolean> {
  if (!isInstanceMounted(target)) {
    return false;
  }

  const result = { hasCalledHandler: false };
  await runInEventBatch([
    () => {
      result.hasCalledHandler = callEventHandlers(target, event, options);
    },
  ]);
  return result.hasCalledHandler;
}

// External fact: React Native batches the state updates of one native event. If a step throws, it
// still runs the next ones, and then throws the first error.
export async function runInEventBatch(steps: ReadonlyArray<() => void>): Promise<void> {
  const state: { firstError: { error: unknown } | null } = { firstError: null };
  await act(() => {
    for (const step of steps) {
      try {
        step();
      } catch (error) {
        state.firstError ??= { error };
      }
    }
  });

  // External fact: `act()` skips the render of the state updates if its callback throws.
  if (state.firstError != null) {
    throw state.firstError.error;
  }
}

// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/renderer/events/dispatchNativeEvent.js
// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/webapis/dom/events/EventTarget.js
export function callEventHandlers(
  target: TestInstance,
  event: SyntheticEvent,
  options?: DispatchOptions,
): boolean {
  if (!isInstanceMounted(target)) {
    return false;
  }

  const config = getEventInternals(event).typeConfig;
  const state: DispatchState = {
    hasCalledHandler: false,
    firstError: null,
    afterTargetHandler: options?.afterTargetHandler,
  };

  getEventInternals(event).isTrusted = true;
  getEventInternals(event).target = target;
  if (config.kind === 'direct') {
    dispatchDirectEvent(event, target, config, state);
  } else {
    dispatchBubblingEvent(event, target, config, state);
  }

  resetEvent(event);

  if (state.firstError != null) {
    throw state.firstError.error;
  }

  return state.hasCalledHandler;
}

export type DispatchOptions = {
  // External fact: React Native's `TextInput` calls `onChange(event)` and then `onChangeText(text)`
  // from the `onChange` handler of its host element. If `onChange` throws, it does not call
  // `onChangeText`.
  afterTargetHandler?: (target: TestInstance, event: SyntheticEvent) => boolean | undefined;
};

function resetEvent(event: SyntheticEvent) {
  getEventInternals(event).eventPhase = SyntheticEvent.NONE;
  getEventInternals(event).currentTarget = null;
  getEventInternals(event).composedPath = [];
  getEventInternals(event).stopPropagation = false;
}

type DispatchState = {
  hasCalledHandler: boolean;
  firstError: { error: unknown } | null;
  afterTargetHandler: DispatchOptions['afterTargetHandler'];
};

function dispatchDirectEvent(
  event: SyntheticEvent,
  target: TestInstance,
  config: DirectEventTypeConfig,
  state: DispatchState,
) {
  getEventInternals(event).composedPath = [target];
  callHandler(event, state, {
    node: target,
    handlerName: config.handlerName,
    phase: SyntheticEvent.AT_TARGET,
    afterHandler: state.afterTargetHandler,
  });
}

function dispatchBubblingEvent(
  event: SyntheticEvent,
  target: TestInstance,
  config: BubblingEventTypeConfig,
  state: DispatchState,
) {
  const path = getAncestorPath(target);
  getEventInternals(event).composedPath = path;

  for (let i = path.length - 1; i >= 0 && !event.isPropagationStopped(); i -= 1) {
    const phase = i === 0 ? SyntheticEvent.AT_TARGET : SyntheticEvent.CAPTURING_PHASE;
    callHandler(event, state, { node: path[i], handlerName: config.captureHandlerName, phase });
  }

  const bubblePath = config.skipBubbling ? [target] : path;
  for (let i = 0; i < bubblePath.length && !event.isPropagationStopped(); i += 1) {
    const isTarget = i === 0;
    callHandler(event, state, {
      node: bubblePath[i],
      handlerName: config.handlerName,
      phase: isTarget ? SyntheticEvent.AT_TARGET : SyntheticEvent.BUBBLING_PHASE,
      afterHandler: isTarget ? state.afterTargetHandler : undefined,
    });
  }
}

export function getAncestorPath(target: TestInstance): TestInstance[] {
  const path: TestInstance[] = [];
  let current: TestInstance | null = target;
  while (current?.parent != null) {
    path.push(current);
    current = current.parent;
  }

  return path;
}

type HandlerCall = {
  node: TestInstance;
  handlerName: string;
  phase: EventPhase;
  afterHandler?: DispatchOptions['afterTargetHandler'];
};

function callHandler(
  event: SyntheticEvent,
  state: DispatchState,
  { node, handlerName, phase, afterHandler }: HandlerCall,
) {
  getEventInternals(event).eventPhase = phase;
  getEventInternals(event).currentTarget = node;

  const handler = getEventHandlerByName(node.props, handlerName);
  if (handler == null && afterHandler == null) {
    return;
  }

  try {
    if (handler != null) {
      state.hasCalledHandler = true;
      handler.call(node, event);
    }

    if (afterHandler?.(node, event) === true) {
      state.hasCalledHandler = true;
    }
  } catch (error) {
    // External fact: React Native and the DOM continue the dispatch after a handler throws. See
    // `handleListenerError()` in `EventTarget.js`.
    if (state.firstError == null) {
      state.firstError = { error };
    }
  }
}
