import type { CreateEventInit, NativeEventPayload } from './event';
import { SyntheticEvent } from './event';
import type { PressabilityEventType } from './event-types';
import { buildTouchPayload } from './touch-payload';

const RESPONDER_DISPATCH_CONFIGS = {
  responderGrant: { registrationName: 'onResponderGrant', dependencies: [] },
  responderRelease: {
    registrationName: 'onResponderRelease',
    dependencies: ['topTouchCancel', 'topTouchEnd'],
  },
} as const;

type ResponderEventType = keyof typeof RESPONDER_DISPATCH_CONFIGS;

// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/renderer/events/ResponderEvent.js
// The responder system calls the handler directly, so the event is not direct or trusted.
export class ResponderEvent extends SyntheticEvent {
  constructor(
    type: ResponderEventType,
    init: { timeStamp?: number },
    nativeEvent: NativeEventPayload,
  ) {
    const dispatchConfig = RESPONDER_DISPATCH_CONFIGS[type];
    super(
      type,
      {
        bubbles: false,
        cancelable: true,
        rnIsDirect: false,
        timeStamp: init.timeStamp,
        dispatchConfig,
      },
      nativeEvent,
      { kind: 'direct', handlerName: dispatchConfig.registrationName },
    );
  }
}

// External fact: in React Native, `onPressIn` and `onLongPress` get the `responderGrant` event, and
// `onPressOut` and `onPress` get the `responderRelease` event.
export function createPressabilityEvent(
  eventType: PressabilityEventType,
  init: CreateEventInit = {},
): ResponderEvent {
  const isTouchStart = eventType === 'pressIn' || eventType === 'longPress';
  const nativeEvent = buildTouchPayload(isTouchStart, init.nativeEvent);
  return new ResponderEvent(
    isTouchStart ? 'responderGrant' : 'responderRelease',
    { timeStamp: init.timeStamp },
    nativeEvent,
  );
}
