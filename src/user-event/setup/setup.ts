import type { TestInstance } from 'test-renderer';

import { jestFakeTimersAreEnabled } from '../../helpers/timers';
import { validateOptions } from '../../helpers/validate-options';
import { wrapAsync } from '../../helpers/wrap-async';
import type { AccessibilityActionName } from '../accessibility-action';
import { accessibilityAction } from '../accessibility-action';
import { clear } from '../clear';
import { paste } from '../paste';
import type { PressOptions } from '../press';
import { longPress, press } from '../press';
import type { ScrollToOptions } from '../scroll';
import { pullToRefresh, scrollTo } from '../scroll';
import type { TypeOptions } from '../type';
import { type } from '../type';
import { wait } from '../utils';

export interface UserEventSetupOptions {
  /**
   * Between some subsequent inputs like typing a series of characters
   * the code execution is delayed per `setTimeout` for (at least) `delay` seconds.
   * This moves the next changes at least to next macro task
   * and allows other (asynchronous) code to run between events.
   *
   * `null` prevents `setTimeout` from being called.
   *
   * @default 0
   */
  delay?: number;

  /**
   * Function to be called to advance fake timers. Setting it is necessary for
   * fake timers to work.
   *
   * @example jest.advanceTimersByTime
   */
  advanceTimers?: (delay: number) => Promise<void> | void;
}

/**
 * This functions allow wait to work correctly under both real and fake Jest timers.
 */
function universalJestAdvanceTimersBy(ms: number) {
  if (jestFakeTimersAreEnabled()) {
    return jest.advanceTimersByTime(ms);
  } else {
    return Promise.resolve();
  }
}

const defaultOptions: Required<UserEventSetupOptions> = {
  delay: 0,
  advanceTimers: universalJestAdvanceTimersBy,
};

/**
 * Creates a new instance of user event instance with the given options.
 *
 * @param options
 * @returns UserEvent instance
 */
export function setup(options?: UserEventSetupOptions): UserEventInstance {
  const config = createConfig(options, setup);
  const instance = createInstance(config);
  return instance;
}

/**
 * Options affecting all user event interactions.
 *
 * @param delay between some subsequent inputs like typing a series of characters
 * @param advanceTimers function to be called to advance fake timers
 */
export interface UserEventConfig {
  delay: number;
  advanceTimers: (delay: number) => Promise<void> | void;
}

function createConfig(
  options: UserEventSetupOptions = {},
  // oxlint-disable-next-line typescript/no-unsafe-function-type
  callsite: Function,
): UserEventConfig {
  const { delay, advanceTimers, ...rest } = options;
  validateOptions('userEvent.setup', rest, callsite);

  return {
    ...defaultOptions,
    ...(delay !== undefined && { delay }),
    ...(advanceTimers !== undefined && { advanceTimers }),
  };
}

/**
 * UserEvent instance used to invoke user interaction functions.
 */
export interface UserEventInstance {
  config: UserEventConfig;

  press: (instance: TestInstance) => Promise<void>;
  longPress: (instance: TestInstance, options?: PressOptions) => Promise<void>;

  /**
   * Simulate user pressing on a given `TextInput` element and typing given text.
   *
   * This method will trigger the events for each character of the text:
   * `keyPress`, `change`, `changeText`, `endEditing`, etc.
   *
   * It will also trigger events connected with entering and leaving the text
   * input.
   *
   * The exact events sent depend on the props of the TextInput (`editable`,
   * `multiline`, etc) and passed options.
   *
   * @param instance TextInput instance to type on
   * @param text Text to type
   * @param options Options affecting typing behavior:
   *  - `skipPress` - if true, `pressIn` and `pressOut` events will not be
   *   triggered.
   * - `submitEditing` - if true, `submitEditing` event will be triggered after
   * typing the text.
   */
  type: (instance: TestInstance, text: string, options?: TypeOptions) => Promise<void>;

  /**
   * Simulate user clearing the text of a given `TextInput` element.
   *
   * This method will simulate:
   * 1. entering TextInput
   * 2. selecting all text
   * 3. pressing backspace to delete all text
   * 4. leaving TextInput
   *
   * @param instance TextInput instance to clear
   */
  clear: (instance: TestInstance) => Promise<void>;

  /**
   * Simulate user pasting the text to a given `TextInput` element.
   *
   * This method will simulate:
   * 1. entering TextInput
   * 2. selecting all text
   * 3. paste the text
   * 4. leaving TextInput
   *
   * @param instance TextInput instance to paste to
   */
  paste: (instance: TestInstance, text: string) => Promise<void>;

  /**
   * Simulate user scrolling a given `ScrollView`-like element.
   *
   * Supported components: ScrollView, FlatList, SectionList
   *
   * @param instance ScrollView-like instance
   * @returns
   */
  scrollTo: (instance: TestInstance, options: ScrollToOptions) => Promise<void>;

  /**
   * Simulate using pull-to-refresh gesture on a given `ScrollView`-like element.
   *
   * Supported components: ScrollView, FlatList, SectionList
   *
   * @param instance ScrollView-like instance
   * @returns
   */
  pullToRefresh: (instance: TestInstance) => Promise<void>;

  /**
   * Simulate an assistive technology (e.g. screen reader) triggering an
   * accessibility action on a given element.
   *
   * The action must be declared in the element's `accessibilityActions` prop and
   * the element must not be disabled, otherwise an error is thrown.
   *
   * @param instance element to trigger the action on
   * @param actionName name of the accessibility action to trigger
   */
  accessibilityAction: (
    instance: TestInstance,
    actionName: AccessibilityActionName,
  ) => Promise<void>;
}

function createInstance(config: UserEventConfig): UserEventInstance {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the methods need `instance` as `this`, so they are assigned below
  const instance = { config } as UserEventInstance;

  // Bind interactions to given User Event instance.
  const api = {
    press: wrapAndBindImpl(instance, press),
    longPress: wrapAndBindImpl(instance, longPress),
    type: wrapAndBindImpl(instance, type),
    clear: wrapAndBindImpl(instance, clear),
    paste: wrapAndBindImpl(instance, paste),
    scrollTo: wrapAndBindImpl(instance, scrollTo),
    pullToRefresh: wrapAndBindImpl(instance, pullToRefresh),
    accessibilityAction: wrapAndBindImpl(instance, accessibilityAction),
  };

  Object.assign(instance, api);
  return instance;
}

/**
 * Wraps user interaction with `wrapAsync` (temporarily disable `act` environment while
 * calling & resolving the async callback, then flush the microtask queue)
 *
 * This implementation is sourced from `testing-library/user-event`
 * @see https://github.com/testing-library/user-event/blob/7a305dee9ab833d6f338d567fc2e862b4838b76a/src/setup/setup.ts#L121
 */
function wrapAndBindImpl<Args extends unknown[], Result>(
  instance: UserEventInstance,
  impl: (this: UserEventInstance, ...args: Args) => Promise<Result>,
) {
  function method(...args: Args) {
    return wrapAsync(() =>
      // oxlint-disable-next-line promise/prefer-await-to-then
      impl.apply(instance, args).then(async (result) => {
        await wait(instance.config);
        return result;
      }),
    );
  }

  // Copy implementation name to the returned function
  Object.defineProperty(method, 'name', { get: () => impl.name });

  return method;
}
