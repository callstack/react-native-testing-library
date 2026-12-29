import type { CreateEventInit, NativeEventPayload } from './event';
import { SyntheticEvent } from './event';
import type { EventTypeConfig, PressabilityEventType } from './event-types';
import { buildTouchPayload } from './touch-payload';

const RESPONDER_DISPATCH_CONFIGS = {
  startShouldSetResponder: {
    phasedRegistrationNames: {
      bubbled: 'onStartShouldSetResponder',
      captured: 'onStartShouldSetResponderCapture',
    },
    dependencies: ['topTouchStart'],
  },
  responderGrant: { registrationName: 'onResponderGrant', dependencies: [] },
  responderStart: { registrationName: 'onResponderStart', dependencies: ['topTouchStart'] },
  responderEnd: {
    registrationName: 'onResponderEnd',
    dependencies: ['topTouchCancel', 'topTouchEnd'],
  },
  responderRelease: {
    registrationName: 'onResponderRelease',
    dependencies: ['topTouchCancel', 'topTouchEnd'],
  },
} as const;

export type ResponderEventType = keyof typeof RESPONDER_DISPATCH_CONFIGS;

type TouchRecord = {
  touchActive: boolean;
  startPageX: number;
  startPageY: number;
  startTimeStamp: number;
  currentPageX: number;
  currentPageY: number;
  currentTimeStamp: number;
  previousPageX: number;
  previousPageY: number;
  previousTimeStamp: number;
};

type TouchHistory = {
  touchBank: TouchRecord[];
  numberActiveTouches: number;
  indexOfSingleActiveTouch: number;
  mostRecentTimeStamp: number;
};

// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/renderer/events/ResponderEvent.js
// The responder system calls the handlers directly, so the events are not direct or trusted.
export class ResponderEvent extends SyntheticEvent {
  private readonly _touchHistory: TouchHistory;

  constructor(
    type: ResponderEventType,
    init: { timeStamp?: number },
    nativeEvent: NativeEventPayload,
  ) {
    const dispatchConfig = RESPONDER_DISPATCH_CONFIGS[type];
    super(
      type,
      {
        cancelable: true,
        rnIsDirect: false,
        timeStamp: init.timeStamp,
        dispatchConfig,
      },
      nativeEvent,
      getResponderTypeConfig(type),
    );
    this._touchHistory = buildTouchHistory(isTouchActive(type), nativeEvent);
  }

  // External fact: `PanResponder` reads the touch position from `touchHistory`, and throws without it.
  get touchHistory(): TouchHistory {
    return this._touchHistory;
  }
}

export function createResponderEvent(
  type: ResponderEventType,
  init: CreateEventInit = {},
): ResponderEvent {
  const nativeEvent = buildTouchPayload(isTouchActive(type), init.nativeEvent);
  return new ResponderEvent(type, { timeStamp: init.timeStamp }, nativeEvent);
}

// External fact: in React Native, `onPressIn` and `onLongPress` get the `responderGrant` event, and
// `onPressOut` and `onPress` get the `responderRelease` event.
export function createPressabilityEvent(
  eventType: PressabilityEventType,
  init: CreateEventInit = {},
): ResponderEvent {
  const isTouchStart = eventType === 'pressIn' || eventType === 'longPress';
  return createResponderEvent(isTouchStart ? 'responderGrant' : 'responderRelease', init);
}

function getResponderTypeConfig(type: ResponderEventType): EventTypeConfig {
  const dispatchConfig = RESPONDER_DISPATCH_CONFIGS[type];
  if ('registrationName' in dispatchConfig) {
    return { kind: 'direct', handlerName: dispatchConfig.registrationName };
  }

  const { bubbled, captured } = dispatchConfig.phasedRegistrationNames;
  return {
    kind: 'bubbling',
    handlerName: bubbled,
    captureHandlerName: captured,
    skipBubbling: false,
  };
}

function isTouchActive(type: ResponderEventType): boolean {
  return type !== 'responderEnd' && type !== 'responderRelease';
}

// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/renderer/events/ResponderTouchHistoryStore.js
function buildTouchHistory(isActive: boolean, nativeEvent: NativeEventPayload): TouchHistory {
  const pageX = Number(nativeEvent.pageX);
  const pageY = Number(nativeEvent.pageY);
  // External fact: `PanResponder` ignores a touch with the timestamp 0, which is the start value of
  // `performance.now()` with Jest fake timers.
  const timeStamp = Math.max(Number(nativeEvent.timestamp), 1);
  const touchRecord: TouchRecord = {
    touchActive: isActive,
    startPageX: pageX,
    startPageY: pageY,
    startTimeStamp: timeStamp,
    currentPageX: pageX,
    currentPageY: pageY,
    currentTimeStamp: timeStamp,
    previousPageX: pageX,
    previousPageY: pageY,
    previousTimeStamp: timeStamp,
  };

  return {
    touchBank: [touchRecord],
    numberActiveTouches: isActive ? 1 : 0,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: timeStamp,
  };
}
