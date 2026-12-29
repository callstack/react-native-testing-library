import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import type { LegacyEvent } from '../../events/create-event';
import { buildTextChangeEvent } from '../../events/create-event';
import { dispatchEvent } from '../../events/dispatch-event';
import { buildTouchEvent } from '../../events/legacy/builders/common';
import { dispatchEvent as dispatchModernEvent } from '../../events/modern/dispatch';
import { SyntheticEvent } from '../../events/modern/event';
import type { PressabilityEventType } from '../../events/modern/event-types';
import { dispatchPressabilityEvent, getDisplayNoneBlocker } from '../../events/modern/pressability';
import { createPressabilityEvent } from '../../events/modern/responder-event';
import { getTextChangeDispatchOptions } from '../../events/modern/text-change';
import { invokeEventHandler } from '../../events/shared/invoke-event-handler';
import { isPointerEventEnabled } from '../../events/shared/pointer-events';
import { isInstanceMounted } from '../../helpers/component-tree';
import { isEditableTextInput } from '../../helpers/text-input';
import type { TextRange } from '../../types';

export class Interaction {
  readonly eventNames: string[] = [];
  readonly skippedTargets: TestInstance[] = [];
  displayNoneBlocker: TestInstance | null = null;
  capturingResponder: TestInstance | null = null;
  hasCalledHandler = false;
  hasUpdatedNativeState = false;
  readonly wasTargetMountedAtStart: boolean;

  constructor(
    readonly name: string,
    public target: TestInstance,
  ) {
    this.wasTargetMountedAtStart = isInstanceMounted(target);
  }

  skipUnreachableTextInput(): boolean {
    this.displayNoneBlocker =
      getConfig().eventSystem === 'modern' ? getDisplayNoneBlocker(this.target) : null;
    const isReachable =
      this.displayNoneBlocker == null &&
      isEditableTextInput(this.target) &&
      isPointerEventEnabled(this.target);
    if (!isReachable) {
      this.skippedTargets.push(this.target);
    }

    return !isReachable;
  }

  async dispatchEvent(eventName: string, event: LegacyEvent | SyntheticEvent) {
    const hasCalledHandler = await dispatchEvent(this.target, eventName, event);
    this.recordEvent(eventName, hasCalledHandler);
  }

  async dispatchTextChangeEvent(text: string, selection: TextRange) {
    const event = buildTextChangeEvent(text, selection);
    if (event instanceof SyntheticEvent) {
      const options = getTextChangeDispatchOptions(text);
      const hasCalledHandler = await dispatchModernEvent(this.target, event, options);
      this.recordEvent('change', hasCalledHandler);
      this.recordEvent('changeText', hasCalledHandler);
      return;
    }

    await this.dispatchEvent('change', event);
    await this.invokeEventHandler('changeText', text);
  }

  // External fact: `Pressable` calls these callbacks from JavaScript, not from a native event.
  async dispatchTouchEvent(eventName: PressabilityEventType) {
    if (getConfig().eventSystem === 'modern') {
      const event = createPressabilityEvent(eventName);
      const { calledEventTypes } = await dispatchPressabilityEvent(
        this.target,
        [eventName],
        event,
        this.target,
      );
      this.recordEvent(eventName, calledEventTypes.includes(eventName));
      return;
    }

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
