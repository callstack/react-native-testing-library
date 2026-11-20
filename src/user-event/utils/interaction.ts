import type { TestInstance } from 'test-renderer';

import type { LegacyEvent } from '../../events/create-event';
import { dispatchEvent } from '../../events/dispatch-event';
import { buildTouchEvent } from '../../events/legacy/builders/common';
import type { SyntheticEvent } from '../../events/modern/event';
import { invokeEventHandler } from '../../events/shared/invoke-event-handler';

export class Interaction {
  readonly eventNames: string[] = [];
  readonly skippedTargets: TestInstance[] = [];
  /** The element whose `display: none` hides the target, so no event reached it. */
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

  /** Dispatches a native event from `createEvent()`, e.g. `buildFocusEvent()`. */
  async dispatchEvent(eventName: string, event: LegacyEvent | SyntheticEvent) {
    const hasCalledHandler = await dispatchEvent(this.target, eventName, event);
    this.recordEvent(eventName, hasCalledHandler);
  }

  /**
   * Calls a touch callback that `Pressable` calls from JavaScript (`pressIn`, `pressOut`,
   * `longPress`, `press`) with a touch event, the way Pressability does.
   */
  async dispatchTouchEvent(eventName: string) {
    await this.invokeEventHandler(eventName, buildTouchEvent());
  }

  /**
   * Calls the target's own handler with the given params, for callbacks that components call
   * from JavaScript instead of dispatching events, e.g. `onChangeText(text)` or `ScrollView`'s
   * `onContentSizeChange(width, height)`.
   */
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
