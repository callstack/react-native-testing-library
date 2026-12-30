import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import { callEventHandlers, runInEventBatch } from '../../events/modern/dispatch';
import type { SyntheticEvent } from '../../events/modern/event';
import { createEvent } from '../../events/modern/event';
import type { PressabilityEventType } from '../../events/modern/event-types';
import {
  callPressabilityCallbacks,
  callResponderHandler,
  DEFAULT_LONG_PRESS_DELAY_MS,
  ensurePressabilityConfigIsAvailable,
  findTouchResponder,
  getLongPressThreshold,
  getPressabilityCallback,
  getPressDiagnostics,
  getTouchPath,
} from '../../events/modern/pressability';
import type { ResponderEventType } from '../../events/modern/responder-event';
import { createPressabilityEvent, createResponderEvent } from '../../events/modern/responder-event';
import { buildTouchPayload } from '../../events/modern/touch-payload';
import { getEventHandlerByName } from '../../events/shared/handler';
import type { UserEventConfig } from '../setup';
import type { Interaction } from '../utils';
import { wait } from '../utils';

export type EmitPressOptions = {
  type: 'press' | 'longPress';
  duration?: number;
};

export async function emitPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  instance: TestInstance,
  options: EmitPressOptions,
) {
  const path = getTouchPath(instance);
  const touchResponder = await findTouchResponder(path);
  if (getConfig().eventDiagnostics) {
    const { skippedTargets, displayNoneBlocker, capturingResponder } = getPressDiagnostics(
      instance,
      touchResponder,
    );
    interaction.skippedTargets.push(...skippedTargets);
    interaction.displayNoneBlocker = displayNoneBlocker;
    interaction.capturingResponder = capturingResponder;
  }

  if (touchResponder == null) {
    if (path.some(hasTouchEventHandler)) {
      await emitTouchWithoutPressability(config, interaction, options, {
        hitTarget: path[0],
        responder: null,
      });
    }

    return;
  }

  interaction.target = touchResponder.instance;
  if (touchResponder.kind === 'responderHandlers') {
    ensurePressabilityConfigIsAvailable();
    await emitTouchWithoutPressability(config, interaction, options, {
      hitTarget: path[0],
      responder: touchResponder.instance,
    });
    return;
  }

  await emitPressabilityTouch(config, interaction, path[0], options);
}

// External fact: on a device, Pressability calls `onPressIn`, `onLongPress`, `onPressOut` and
// `onPress` in this order. `onPressIn` and `onLongPress` get the same event, and so do `onPressOut`
// and `onPress`.
async function emitPressabilityTouch(
  config: UserEventConfig,
  interaction: Interaction,
  hitTarget: TestInstance,
  options: EmitPressOptions,
) {
  const responder = interaction.target;
  const callCallbacks = (eventTypes: PressabilityEventType[], event: SyntheticEvent) => {
    const calledEventTypes = callPressabilityCallbacks(responder, eventTypes, event, hitTarget);
    for (const eventType of eventTypes) {
      interaction.recordEvent(eventType, calledEventTypes.includes(eventType));
    }
  };

  await wait(config);
  const isLongPress =
    options.type === 'longPress' &&
    (options.duration == null || options.duration >= getLongPressThreshold(responder));
  const touchStartEvent = createTouchEvent('touchStart');
  const pressStartEvent = createPressabilityEvent('pressIn', {
    nativeEvent: touchStartEvent.nativeEvent,
  });
  await dispatchTouch(interaction, hitTarget, touchStartEvent, [
    () => callCallbacks(['pressIn'], pressStartEvent),
  ]);

  await wait(config, options.duration);
  if (isLongPress) {
    await runInEventBatch([() => callCallbacks(['longPress'], pressStartEvent)]);
  }

  // External fact: Pressability does not call `onPress` after a long press if there is an
  // `onLongPress`.
  const isPressCanceledByLongPress =
    isLongPress && getPressabilityCallback(responder, 'longPress') != null;
  const touchEndEvent = createTouchEvent('touchEnd');
  const pressEndEvent = createPressabilityEvent('pressOut', {
    nativeEvent: touchEndEvent.nativeEvent,
  });
  await dispatchTouch(interaction, hitTarget, touchEndEvent, [
    () =>
      callCallbacks(
        isPressCanceledByLongPress ? ['pressOut'] : ['pressOut', 'press'],
        pressEndEvent,
      ),
  ]);
}

// External fact: a responder without Pressability, such as `PanResponder` or a shape of
// `react-native-svg`, handles the touch with its own responder handlers. These handlers and
// `onTouchStart` can start their own timer for a long press.
async function emitTouchWithoutPressability(
  config: UserEventConfig,
  interaction: Interaction,
  options: EmitPressOptions,
  { hitTarget, responder }: { hitTarget: TestInstance; responder: TestInstance | null },
) {
  const dispatch = async (
    touchEventType: 'touchStart' | 'touchEnd',
    responderEventTypes: ResponderEventType[],
  ) => {
    const touchEvent = createTouchEvent(touchEventType);
    const callHandler = (eventType: ResponderEventType) => () => {
      if (responder != null) {
        const event = createResponderEvent(eventType, { nativeEvent: touchEvent.nativeEvent });
        const hasCalledHandler = callResponderHandler(responder, event, hitTarget);
        interaction.recordEvent(event.type, hasCalledHandler);
      }
    };

    await dispatchTouch(
      interaction,
      hitTarget,
      touchEvent,
      responderEventTypes.map((eventType) => callHandler(eventType)),
    );
  };

  await wait(config);
  await dispatch('touchStart', ['responderGrant', 'responderStart']);

  const defaultDuration = options.type === 'longPress' ? DEFAULT_LONG_PRESS_DELAY_MS : undefined;
  await wait(config, options.duration ?? defaultDuration);
  await dispatch('touchEnd', ['responderEnd', 'responderRelease']);
}

// External fact: for each native touch, React Native first calls the responder, and then dispatches
// the touch event from the hit target, also when no element is the responder.
async function dispatchTouch(
  interaction: Interaction,
  hitTarget: TestInstance,
  touchEvent: SyntheticEvent,
  responderSteps: Array<() => void>,
) {
  await runInEventBatch([
    ...responderSteps,
    () => {
      if (callEventHandlers(hitTarget, touchEvent)) {
        interaction.hasCalledHandler = true;
      }
    },
  ]);
}

function createTouchEvent(eventType: 'touchStart' | 'touchEnd'): SyntheticEvent {
  return createEvent(eventType, {
    nativeEvent: buildTouchPayload(eventType === 'touchStart', undefined),
  });
}

function hasTouchEventHandler(instance: TestInstance): boolean {
  return ['onTouchStart', 'onTouchStartCapture', 'onTouchEnd', 'onTouchEndCapture'].some(
    (handlerName) => getEventHandlerByName(instance.props, handlerName) != null,
  );
}
