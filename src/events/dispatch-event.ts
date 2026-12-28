import type { TestInstance } from 'test-renderer';

import type { LegacyEvent } from './create-event';
import { dispatchEvent as dispatchModernEvent } from './modern/dispatch';
import { SyntheticEvent } from './modern/event';
import { invokeEventHandler } from './shared/invoke-event-handler';

export async function dispatchEvent(
  instance: TestInstance,
  eventType: string,
  event: SyntheticEvent | LegacyEvent,
): Promise<boolean> {
  if (event instanceof SyntheticEvent) {
    return await dispatchModernEvent(instance, event);
  }

  return await invokeEventHandler(instance, eventType, event);
}
