export class EventEntry {
  constructor(
    readonly name: string,
    readonly payload: unknown,
  ) {}
}

export function createEventLogger() {
  const events: EventEntry[] = [];
  const logEvent = (name: string) => {
    return (event: unknown) => {
      events.push(new EventEntry(name, event));
    };
  };

  return { events, logEvent };
}

export function getEventsNames(events: EventEntry[]) {
  return events.map((event) => event.name);
}

export type TouchEventPayload = {
  nativeEvent: Record<string, unknown>;
  dispatchConfig?: object;
};

export function getTouchEventPayloads(events: EventEntry[]): TouchEventPayload[] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the press events in the tests always have a payload with `nativeEvent`
  return events.map((event) => event.payload as TouchEventPayload);
}

export function lastEventPayload(events: EventEntry[], name: string) {
  return events.filter((e) => e.name === name).pop()?.payload;
}
