import type { TestInstance } from 'test-renderer';

import type { LegacyEvent } from '../../events/create-event';
import { dispatchEvent } from '../../events/dispatch-event';
import { buildTouchEvent } from '../../events/legacy/builders/common';
import type { SyntheticEvent } from '../../events/modern/event';
import { invokeEventHandler } from '../../events/shared/invoke-event-handler';
import { isInstanceMounted } from '../../helpers/component-tree';

export class Interaction {
  readonly eventNames: string[] = [];
  readonly skippedTargets: TestInstance[] = [];
  displayNoneBlocker: TestInstance | null = null;
  hasCalledHandler = false;
  hasUpdatedNativeState = false;
  readonly wasTargetMountedAtStart: boolean;

  constructor(
    readonly name: string,
    public target: TestInstance,
  ) {
    this.wasTargetMountedAtStart = isInstanceMounted(target);
  }

  async dispatchEvent(eventName: string, event: LegacyEvent | SyntheticEvent) {
    const hasCalledHandler = await dispatchEvent(this.target, eventName, event);
    this.recordEvent(eventName, hasCalledHandler);
  }

  // External fact: `Pressable` calls these callbacks from JavaScript, not from a native event.
  async dispatchTouchEvent(eventName: string) {
    await this.invokeEventHandler(eventName, buildTouchEvent());
  }

  async invokeEventHandler(eventName: string, ...params: unknown[]) {
    const hasCalledHandler = await invokeEventHandler(this.target, eventName, ...params);
    this.recordEvent(eventName, hasCalledHandler);
  }

  recordEvent(eventName: string, hasCalledHandler: boolean) {
    this.eventNames.push(eventName);
    if (hasCalledHandler) {
      this.hasCalledHandler = true;
    }
  }
}
