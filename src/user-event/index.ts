import type { UserEventInstance, UserEventSetupOptions } from './setup';
import { setup } from './setup';

export type { UserEventConfig, UserEventInstance } from './setup';

interface UserEvent extends Omit<UserEventInstance, 'config'> {
  /** Creates a new `userEvent` instance with the given options. */
  setup: (options?: UserEventSetupOptions) => UserEventInstance;
}

/**
 * Simulates user interactions. The methods other than `setup` give direct access, for compatibility
 * with User Event v13.
 */
export const userEvent: UserEvent = {
  setup,
  press: (instance) => setup().press(instance),
  longPress: (instance, options) => setup().longPress(instance, options),
  type: (instance, text, options) => setup().type(instance, text, options),
  clear: (instance) => setup().clear(instance),
  paste: (instance, text) => setup().paste(instance, text),
  scrollTo: (instance, options) => setup().scrollTo(instance, options),
  pullToRefresh: (instance) => setup().pullToRefresh(instance),
  accessibilityAction: (instance, actionName) => setup().accessibilityAction(instance, actionName),
};
