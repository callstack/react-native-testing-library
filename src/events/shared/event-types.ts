export const SCROLL_EVENT_TYPES = [
  'scroll',
  'scrollBeginDrag',
  'scrollEndDrag',
  'momentumScrollBegin',
  'momentumScrollEnd',
] as const;

export type ScrollEventType = (typeof SCROLL_EVENT_TYPES)[number];

export function isScrollEventType(eventType: string): eventType is ScrollEventType {
  return (SCROLL_EVENT_TYPES as readonly string[]).includes(eventType);
}

const TOUCH_EVENT_TYPES: Readonly<Record<string, boolean>> = {
  touchStart: true,
  touchMove: true,
  touchEnd: false,
  touchCancel: false,
};

export function isTouchEventType(eventType: string): boolean {
  return Object.hasOwn(TOUCH_EVENT_TYPES, eventType);
}

export function isActiveTouchEventType(eventType: string): boolean {
  return TOUCH_EVENT_TYPES[eventType] ?? false;
}
