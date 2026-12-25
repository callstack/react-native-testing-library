import type { TestInstance } from 'test-renderer';

import type { AccessibilityActionName } from './accessibility-action';
import type { PressOptions } from './press';
import type { ScrollToOptions } from './scroll';
import { setup } from './setup';
import type { TypeOptions } from './type';

export type { UserEventConfig, UserEventInstance } from './setup';

/**
 * Simulates user interactions. The methods other than `setup` give direct access, for compatibility
 * with User Event v13.
 */
export const userEvent = {
  setup,
  press: (instance: TestInstance) => setup().press(instance),
  longPress: (instance: TestInstance, options?: PressOptions) =>
    setup().longPress(instance, options),
  type: (instance: TestInstance, text: string, options?: TypeOptions) =>
    setup().type(instance, text, options),
  clear: (instance: TestInstance) => setup().clear(instance),
  paste: (instance: TestInstance, text: string) => setup().paste(instance, text),
  scrollTo: (instance: TestInstance, options: ScrollToOptions) =>
    setup().scrollTo(instance, options),
  pullToRefresh: (instance: TestInstance) => setup().pullToRefresh(instance),
  accessibilityAction: (instance: TestInstance, actionName: AccessibilityActionName) =>
    setup().accessibilityAction(instance, actionName),
};
