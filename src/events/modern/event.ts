import type { TestInstance } from 'test-renderer';

import type { CustomEventDispatch, EventTypeConfig } from './event-types';
import { getCustomEventTypeConfig, getEventTypeConfig } from './event-types';

export type NativeEventPayload = Record<string, unknown>;

// External fact: React calls handler props "registration names".
export type DispatchConfig =
  | { phasedRegistrationNames: { bubbled: string; captured: string; skipBubbling?: boolean } }
  | { registrationName: string; dependencies?: readonly string[] };

export type CreateEventInit = {
  nativeEvent?: NativeEventPayload;
  // External fact: React Native uses `nativeEvent.timeStamp ?? nativeEvent.timestamp`.
  timeStamp?: number;
  dispatch?: CustomEventDispatch;
};

type SyntheticEventInit = {
  bubbles?: boolean;
  cancelable?: boolean;
  rnIsDirect?: boolean;
  timeStamp?: number;
  dispatchConfig?: DispatchConfig;
};

const NONE = 0;
const CAPTURING_PHASE = 1;
const AT_TARGET = 2;
const BUBBLING_PHASE = 3;

export type EventPhase =
  | typeof NONE
  | typeof CAPTURING_PHASE
  | typeof AT_TARGET
  | typeof BUBBLING_PHASE;

type EventInternals = {
  readonly typeConfig: EventTypeConfig;
  target: TestInstance | null;
  currentTarget: TestInstance | null;
  eventPhase: EventPhase;
  composedPath: TestInstance[];
  stopPropagation: boolean;
  isTrusted: boolean;
};

const eventInternals = new WeakMap<SyntheticEvent, EventInternals>();

// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/renderer/events/LegacySyntheticEvent.js
// Ref: https://github.com/facebook/react-native/blob/v0.89.1/packages/react-native/src/private/webapis/dom/events/Event.js
export class SyntheticEvent {
  static readonly NONE = NONE;
  static readonly CAPTURING_PHASE = CAPTURING_PHASE;
  static readonly AT_TARGET = AT_TARGET;
  static readonly BUBBLING_PHASE = BUBBLING_PHASE;

  private readonly _type: string;
  private readonly _bubbles: boolean;
  private readonly _cancelable: boolean;
  private readonly _rnIsDirect: boolean;
  private readonly _timeStamp: number;
  private readonly _nativeEvent: NativeEventPayload;
  private readonly _dispatchConfig: DispatchConfig;
  private _defaultPrevented = false;

  constructor(
    type: string,
    init: SyntheticEventInit,
    nativeEvent: NativeEventPayload,
    typeConfig: EventTypeConfig,
  ) {
    this._type = type;
    this._bubbles = init.bubbles ?? (typeConfig.kind === 'bubbling' && !typeConfig.skipBubbling);
    this._cancelable = Boolean(init.cancelable);
    this._rnIsDirect = init.rnIsDirect ?? typeConfig.kind === 'direct';
    this._timeStamp = init.timeStamp ?? performance.now();
    this._nativeEvent = nativeEvent;
    this._dispatchConfig = init.dispatchConfig ?? toDispatchConfig(typeConfig);
    eventInternals.set(this, {
      typeConfig,
      target: null,
      currentTarget: null,
      eventPhase: NONE,
      composedPath: [],
      stopPropagation: false,
      isTrusted: false,
    });
  }

  // External fact: React Native keeps these constants on the prototype, not on each event.
  get NONE(): typeof NONE {
    return NONE;
  }

  get CAPTURING_PHASE(): typeof CAPTURING_PHASE {
    return CAPTURING_PHASE;
  }

  get AT_TARGET(): typeof AT_TARGET {
    return AT_TARGET;
  }

  get BUBBLING_PHASE(): typeof BUBBLING_PHASE {
    return BUBBLING_PHASE;
  }

  get type(): string {
    return this._type;
  }

  get bubbles(): boolean {
    return this._bubbles;
  }

  // External fact: React Native never creates composed events.
  get composed(): boolean {
    return false;
  }

  get cancelable(): boolean {
    return this._cancelable;
  }

  get rnIsDirect(): boolean {
    return this._rnIsDirect;
  }

  get timeStamp(): number {
    return this._timeStamp;
  }

  get nativeEvent(): NativeEventPayload {
    return this._nativeEvent;
  }

  get dispatchConfig(): DispatchConfig {
    return this._dispatchConfig;
  }

  get defaultPrevented(): boolean {
    return this._defaultPrevented;
  }

  get target(): TestInstance | null {
    return getEventInternals(this).target;
  }

  get currentTarget(): TestInstance | null {
    return getEventInternals(this).currentTarget;
  }

  get eventPhase(): EventPhase {
    return getEventInternals(this).eventPhase;
  }

  // External fact: React Native marks the events that it dispatches as trusted.
  get isTrusted(): boolean {
    return getEventInternals(this).isTrusted;
  }

  get cancelBubble(): boolean {
    return getEventInternals(this).stopPropagation;
  }

  set cancelBubble(value: boolean) {
    if (value) {
      getEventInternals(this).stopPropagation = true;
    }
  }

  composedPath(): TestInstance[] {
    return getEventInternals(this).composedPath.slice();
  }

  preventDefault(): void {
    if (this._cancelable) {
      this._defaultPrevented = true;
    }
  }

  stopPropagation(): void {
    getEventInternals(this).stopPropagation = true;
  }

  stopImmediatePropagation(): void {
    getEventInternals(this).stopPropagation = true;
  }

  // External fact: React Native no longer pools events.
  persist(): void {}

  isDefaultPrevented(): boolean {
    return this.defaultPrevented;
  }

  isPropagationStopped(): boolean {
    return this.cancelBubble;
  }
}

export function createEvent(eventType: string, init: CreateEventInit = {}): SyntheticEvent {
  const config =
    init.dispatch != null
      ? getCustomEventTypeConfig(eventType, init.dispatch)
      : getEventTypeConfig(eventType);
  if (config == null) {
    throw new Error(
      `"${eventType}" is not an event type React Native knows. Pass \`dispatch\` for a custom event.`,
    );
  }

  const nativeEvent = init.nativeEvent ?? {};
  const nativeTimeStamp = nativeEvent.timeStamp ?? nativeEvent.timestamp;
  const timeStamp =
    init.timeStamp ?? (typeof nativeTimeStamp === 'number' ? nativeTimeStamp : undefined);
  return new SyntheticEvent(
    // External fact: the event type in React Native is the lowercase name, e.g. `pointerup`.
    eventType.toLowerCase(),
    { cancelable: true, timeStamp },
    nativeEvent,
    config,
  );
}

export function getEventInternals(event: SyntheticEvent): EventInternals {
  const internals = eventInternals.get(event);
  /* istanbul ignore next -- the constructor always sets the internals */
  if (internals == null) {
    throw new Error('The event has no internals.');
  }

  return internals;
}

function toDispatchConfig(config: EventTypeConfig): DispatchConfig {
  if (config.kind === 'direct') {
    return { registrationName: config.handlerName };
  }

  return {
    phasedRegistrationNames: {
      bubbled: config.handlerName,
      captured: config.captureHandlerName,
      ...(config.skipBubbling ? { skipBubbling: true } : {}),
    },
  };
}
