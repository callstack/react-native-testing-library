import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import type { SyntheticEvent } from '../../events/modern/event';
import type { PressabilityEventType } from '../../events/modern/event-types';
import {
  DEFAULT_LONG_PRESS_DELAY_MS,
  dispatchPressabilityEvent,
  dispatchResponderEvents,
  ensurePressabilityConfigIsAvailable,
  findTouchResponder,
  getLongPressThreshold,
  getPressabilityCallback,
  getPressDiagnostics,
  getTouchPath,
} from '../../events/modern/pressability';
import type { ResponderEventType } from '../../events/modern/responder-event';
import { createPressabilityEvent, createResponderEvent } from '../../events/modern/responder-event';
import type { UserEventConfig } from '../setup';
import type { Interaction } from '../utils';
import { wait } from '../utils';

export type EmitPressOptions = {
  type: 'press' | 'longPress';
  duration?: number;
};

// External fact: on a device, Pressability calls `onPressIn`, `onLongPress`, `onPressOut` and
// `onPress` in this order. `onPressIn` and `onLongPress` get the same event, and so do `onPressOut`
// and `onPress`.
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
    return;
  }

  const responder = touchResponder.instance;
  interaction.target = responder;
  if (touchResponder.kind === 'responderHandlers') {
    await emitResponderEvents(config, interaction, path[0], options);
    return;
  }

  const dispatch = async (eventTypes: PressabilityEventType[], event: SyntheticEvent) => {
    const { calledEventTypes } = await dispatchPressabilityEvent(
      responder,
      eventTypes,
      event,
      path[0],
    );
    for (const eventType of eventTypes) {
      interaction.recordEvent(eventType, calledEventTypes.includes(eventType));
    }
  };

  await wait(config);
  const isLongPress =
    options.type === 'longPress' &&
    (options.duration == null || options.duration >= getLongPressThreshold(responder));
  const pressStartEvent = createPressabilityEvent('pressIn');
  await dispatch(['pressIn'], pressStartEvent);

  await wait(config, options.duration);
  if (isLongPress) {
    await dispatch(['longPress'], pressStartEvent);
  }

  // External fact: Pressability does not call `onPress` after a long press if there is an
  // `onLongPress`.
  const isPressCanceledByLongPress =
    isLongPress && getPressabilityCallback(responder, 'longPress') != null;
  const pressEndEvent = createPressabilityEvent('pressOut');
  await dispatch(isPressCanceledByLongPress ? ['pressOut'] : ['pressOut', 'press'], pressEndEvent);
}

// External fact: a responder without Pressability, such as `PanResponder` or a shape of
// `react-native-svg`, handles the touch with its own responder handlers, and can use its own timer
// for a long press.
async function emitResponderEvents(
  config: UserEventConfig,
  interaction: Interaction,
  hitTarget: TestInstance,
  options: EmitPressOptions,
) {
  ensurePressabilityConfigIsAvailable();

  const responder = interaction.target;
  const dispatch = async (eventTypes: ResponderEventType[]) => {
    const events = eventTypes.map((eventType) => createResponderEvent(eventType));
    const handledEvents = await dispatchResponderEvents(responder, events, hitTarget);
    for (const event of events) {
      interaction.recordEvent(event.type, handledEvents.includes(event));
    }
  };

  await wait(config);
  await dispatch(['responderGrant', 'responderStart']);

  const defaultDuration = options.type === 'longPress' ? DEFAULT_LONG_PRESS_DELAY_MS : undefined;
  await wait(config, options.duration ?? defaultDuration);
  await dispatch(['responderEnd', 'responderRelease']);
}
