import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import {
  buildResponderGrantEvent,
  buildResponderReleaseEvent,
  buildTouchEvent,
  getEventHandlerFromProps,
  isPointerEventEnabled,
} from '../../events';
import { isTestInstance } from '../../helpers/component-tree';
import { ErrorWithStack } from '../../helpers/errors';
import { isHostText, isHostTextInput } from '../../helpers/host-component-names';
import type { HostProps } from '../../helpers/host-props';
import type { UserEventConfig, UserEventInstance } from '../setup';
import { Interaction, wait, warnAboutUnhandledInteraction } from '../utils';

// These are constants defined in the React Native repo
// See: https://github.com/facebook/react-native/blob/50e38cc9f1e6713228a91ad50f426c4f65e65e1a/packages/react-native/Libraries/Pressability/Pressability.js#L264
export const DEFAULT_MIN_PRESS_DURATION = 130;
export const DEFAULT_LONG_PRESS_DELAY_MS = 500;

export interface PressOptions {
  duration?: number;
}

export async function press(this: UserEventInstance, instance: TestInstance): Promise<void> {
  if (!isTestInstance(instance)) {
    throw new ErrorWithStack(`press() works only with host instances.`, press);
  }

  const interaction = new Interaction('press', instance);
  await basePress(this.config, interaction, instance, {
    type: 'press',
  });
  warnAboutUnhandledInteraction(interaction);
}

export async function longPress(
  this: UserEventInstance,
  instance: TestInstance,
  options?: PressOptions,
): Promise<void> {
  if (!isTestInstance(instance)) {
    throw new ErrorWithStack(`longPress() works only with host instances.`, longPress);
  }

  const interaction = new Interaction('longPress', instance);
  await basePress(this.config, interaction, instance, {
    type: 'longPress',
    duration: options?.duration ?? DEFAULT_LONG_PRESS_DELAY_MS,
  });
  warnAboutUnhandledInteraction(interaction);
}

interface BasePressOptions {
  type: 'press' | 'longPress';
  duration?: number;
}

const basePress = async (
  config: UserEventConfig,
  interaction: Interaction,
  instance: TestInstance,
  options: BasePressOptions,
): Promise<void> => {
  if (isEnabledHostElement(instance) && hasPressEventHandler(instance)) {
    interaction.target = instance;
    await emitDirectPressEvents(config, interaction, options);
    return;
  }

  if (isEnabledTouchResponder(instance)) {
    interaction.target = instance;
    await emitPressabilityPressEvents(config, interaction, options);
    return;
  }

  // The element could handle the press, but is disabled or blocks touches.
  if (hasPressEventHandler(instance) || instance.props.onStartShouldSetResponder) {
    interaction.skippedTargets.push(instance);
  }

  if (!instance.parent) {
    return;
  }

  await basePress(config, interaction, instance.parent, options);
};

function isEnabledHostElement(instance: TestInstance) {
  if (!isPointerEventEnabled(instance)) {
    return false;
  }

  if (isHostText(instance)) {
    return instance.props.disabled !== true;
  }

  if (isHostTextInput(instance)) {
    return instance.props.editable !== false;
  }

  return true;
}

function isEnabledTouchResponder(instance: TestInstance) {
  const props: HostProps = instance.props;
  return isPointerEventEnabled(instance) && props.onStartShouldSetResponder?.();
}

function hasPressEventHandler(instance: TestInstance) {
  return (
    getEventHandlerFromProps(instance.props, 'press') ||
    getEventHandlerFromProps(instance.props, 'longPress') ||
    getEventHandlerFromProps(instance.props, 'pressIn') ||
    getEventHandlerFromProps(instance.props, 'pressOut')
  );
}

/**
 * Dispatches a press event sequence for host instances that have `onPress*` event handlers.
 */
async function emitDirectPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: BasePressOptions,
) {
  await wait(config);
  await interaction.dispatchEvent('pressIn', buildTouchEvent());

  await wait(config, options.duration);

  // Long press events are emitted before `pressOut`.
  if (options.type === 'longPress') {
    await interaction.dispatchEvent('longPress', buildTouchEvent());
  }

  await interaction.dispatchEvent('pressOut', buildTouchEvent());

  // Regular press events are emitted after `pressOut` according to the React Native docs.
  // See: https://reactnative.dev/docs/pressable#onpress
  // Experimentally for very short presses (< 130ms) `press` events are actually emitted before `onPressOut`, but
  // we will ignore that as in reality most pressed would be above the 130ms threshold.
  if (options.type === 'press') {
    await interaction.dispatchEvent('press', buildTouchEvent());
  }
}

async function emitPressabilityPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: BasePressOptions,
) {
  await wait(config);

  await interaction.dispatchEvent('responderGrant', buildResponderGrantEvent());
  const pressInTime = Date.now();

  const duration = options.duration ?? DEFAULT_MIN_PRESS_DURATION;
  await wait(config, duration);

  const pressOutTime = Date.now();
  await interaction.dispatchEvent('responderRelease', buildResponderReleaseEvent());

  // React Native delays `pressOut` until DEFAULT_MIN_PRESS_DURATION has passed
  // since press in, measured with `Date.now()`. Wait out the rest of it, so that
  // `press()` does not return before `pressOut`. Use measured time, not `duration`:
  // real timers can fire slightly early relative to `Date.now()`.
  const remainingPressDuration = DEFAULT_MIN_PRESS_DURATION - (pressOutTime - pressInTime);
  if (remainingPressDuration > 0) {
    await act(() => wait(config, remainingPressDuration));
  }
}
