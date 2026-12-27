import type { TestInstance } from 'test-renderer';

import { dispatchEvent } from '../../events';
import { isInstanceMounted } from '../../helpers/component-tree';

export class Interaction {
  readonly eventNames: string[] = [];
  readonly skippedTargets: TestInstance[] = [];
  hasCalledHandler = false;
  hasUpdatedNativeState = false;
  readonly wasTargetMountedAtStart: boolean;

  constructor(
    readonly name: string,
    public target: TestInstance,
  ) {
    this.wasTargetMountedAtStart = isInstanceMounted(target);
  }

  async dispatchEvent(eventName: string, ...event: unknown[]) {
    const hasCalledHandler = await dispatchEvent(this.target, eventName, ...event);
    this.recordEvent(eventName, hasCalledHandler);
  }

  recordEvent(eventName: string, hasCalledHandler: boolean) {
    this.eventNames.push(eventName);
    if (hasCalledHandler) {
      this.hasCalledHandler = true;
    }
  }
}
