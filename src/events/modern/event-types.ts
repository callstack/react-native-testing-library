import { getEventHandlerName } from '../shared/handler';

// External fact: `@react-native/jest-preset` mocks native components, so React Native's view config
// registry is empty in Jest. These lists are copies of `BaseViewConfig.{ios,android}.js` and of the
// view configs of the built-in components.

export const BUBBLING_EVENT_TYPES = [
  'blur',
  'change',
  'click',
  'endEditing',
  'focus',
  'gotPointerCapture',
  'keyDown',
  'keyPress',
  'keyUp',
  'lostPointerCapture',
  'pointerCancel',
  'pointerDown',
  'pointerEnter',
  'pointerLeave',
  'pointerMove',
  'pointerOut',
  'pointerOver',
  'pointerUp',
  'press',
  'select',
  'submitEditing',
  'touchCancel',
  'touchEnd',
  'touchMove',
  'touchStart',
] as const;

export type BubblingEventType = (typeof BUBBLING_EVENT_TYPES)[number];

// External fact: these events have the full capture phase, but only the target gets them in the
// bubble phase.
export const SKIP_BUBBLING_EVENT_TYPES: readonly BubblingEventType[] = [
  'pointerEnter',
  'pointerLeave',
];

export const DIRECT_EVENT_TYPES = [
  'accessibilityAction',
  'accessibilityEscape',
  'accessibilityTap',
  'changeSync',
  'contentSizeChange',
  'dismiss',
  'drawerClose',
  'drawerOpen',
  'drawerSlide',
  'drawerStateChanged',
  'error',
  'insertInputSuggestion',
  'keyPressSync',
  'layout',
  'load',
  'loadEnd',
  'loadStart',
  'loadingError',
  'loadingFinish',
  'loadingStart',
  'magicTap',
  'message',
  'modeChange',
  'momentumScrollBegin',
  'momentumScrollEnd',
  'orientationChange',
  'partialLoad',
  'progress',
  'refresh',
  'requestClose',
  'safeAreaInsetsChange',
  'scroll',
  'scrollBeginDrag',
  'scrollEndDrag',
  'scrollToTop',
  'selectionChange',
  'show',
  // External fact: the source is the inline view config in `TextNativeComponent.js`, which React
  // Native does not export.
  'textLayout',
] as const;

export type DirectEventType = (typeof DIRECT_EVENT_TYPES)[number];

// External fact: these are not native events. Pressability calls them on the touch responder from
// responder events. `press` is also a native event type, but `Pressable` gets it from Pressability.
export const PRESSABILITY_EVENT_TYPES = ['press', 'pressIn', 'pressOut', 'longPress'] as const;

export type PressabilityEventType = (typeof PRESSABILITY_EVENT_TYPES)[number];

export function isPressabilityEventType(eventType: string): eventType is PressabilityEventType {
  return includes(PRESSABILITY_EVENT_TYPES, eventType);
}

export type KnownEventType = BubblingEventType | DirectEventType | PressabilityEventType;

const DIRECT_EVENT_HANDLER_NAMES: Readonly<Record<string, string>> = {
  // External fact: added in React Native 0.89.
  safeAreaInsetsChange: 'experimental_onSafeAreaInsetsChange',
};

export type BubblingEventTypeConfig = {
  kind: 'bubbling';
  handlerName: string;
  captureHandlerName: string;
  skipBubbling: boolean;
};

export type DirectEventTypeConfig = {
  kind: 'direct';
  handlerName: string;
};

export type EventTypeConfig = BubblingEventTypeConfig | DirectEventTypeConfig;

// External fact: the codegen spec of a native component declares each handler prop as
// `DirectEventHandler` or `BubblingEventHandler`.
export const CUSTOM_EVENT_DISPATCHES = ['direct', 'bubbling'] as const;

export type CustomEventDispatch = (typeof CUSTOM_EVENT_DISPATCHES)[number];

export function getEventTypeConfig(eventType: string): EventTypeConfig | null {
  if (includes(BUBBLING_EVENT_TYPES, eventType)) {
    return getBubblingEventTypeConfig(eventType, includes(SKIP_BUBBLING_EVENT_TYPES, eventType));
  }

  if (includes(DIRECT_EVENT_TYPES, eventType)) {
    return {
      kind: 'direct',
      handlerName: DIRECT_EVENT_HANDLER_NAMES[eventType] ?? getEventHandlerName(eventType),
    };
  }

  return null;
}

// External fact: codegen derives handler props from the event type (`onPageSelected`,
// `onPageSelectedCapture`), and its bubbling events always bubble. See `GenerateViewConfigJs.js`.
export function getCustomEventTypeConfig(
  eventType: string,
  dispatch: CustomEventDispatch,
): EventTypeConfig {
  if (dispatch === 'bubbling') {
    return getBubblingEventTypeConfig(eventType, false);
  }

  return { kind: 'direct', handlerName: getEventHandlerName(eventType) };
}

function getBubblingEventTypeConfig(
  eventType: string,
  skipBubbling: boolean,
): BubblingEventTypeConfig {
  const handlerName = getEventHandlerName(eventType);
  return {
    kind: 'bubbling',
    handlerName,
    captureHandlerName: `${handlerName}Capture`,
    skipBubbling,
  };
}

function includes(eventTypes: readonly string[], eventType: string): boolean {
  return eventTypes.includes(eventType);
}
