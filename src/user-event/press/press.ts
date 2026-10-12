import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { getConfig } from '../../config';
import { buildResponderGrantEvent, buildResponderReleaseEvent } from '../../events/legacy';
import { isTestInstance } from '../../helpers/component-tree';
import { ErrorWithStack } from '../../helpers/errors';
import { findPressTarget as findLegacyPressTarget } from '../legacy/press';
import { findPressTarget as findModernPressTarget } from '../modern/press';
import type { UserEventConfig, UserEventInstance } from '../setup';
import { Interaction, wait, warnAboutUnhandledInteraction } from '../utils';

// Ref: https://github.com/facebook/react-native/blob/50e38cc9f1e6713228a91ad50f426c4f65e65e1a/packages/react-native/Libraries/Pressability/Pressability.js#L264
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
  const findPressTarget =
    getConfig().unstable_eventSystem === 'modern' ? findModernPressTarget : findLegacyPressTarget;
  const targetKind = findPressTarget(interaction, instance);
  if (targetKind === 'host') {
    await emitDirectPressEvents(config, interaction, options);
  } else if (targetKind === 'responder') {
    await emitPressabilityPressEvents(config, interaction, options);
  }
};

/**
 * Dispatches a press event sequence for host instances that have `onPress*` event handlers.
 */
async function emitDirectPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: BasePressOptions,
) {
  await wait(config);
  await interaction.dispatchTouchEvent('pressIn');

  await wait(config, options.duration);

  // External fact: React Native emits `longPress` before `pressOut`, and `press` after it.
  // On a device, a very short press (< 130 ms) can emit `press` before `pressOut`, but most real
  // presses are longer. https://reactnative.dev/docs/pressable#onpress
  if (options.type === 'longPress') {
    await interaction.dispatchTouchEvent('longPress');
  }

  await interaction.dispatchTouchEvent('pressOut');

  // Regular press events are emitted after `pressOut` according to the React Native docs.
  // See: https://reactnative.dev/docs/pressable#onpress
  // Experimentally for very short presses (< 130ms) `press` events are actually emitted before `onPressOut`, but
  // we will ignore that as in reality most pressed would be above the 130ms threshold.
  // Like the touch callbacks above, `press` is called only on the target, with a touch event.
  // Dispatching it would bubble it to `onPress` of ancestors, which the responder system doesn't do.
  if (options.type === 'press') {
    await interaction.dispatchTouchEvent('press');
  }
}

async function emitPressabilityPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: BasePressOptions,
) {
  await wait(config);

  await interaction.invokeEventHandler('responderGrant', buildResponderGrantEvent());

  const duration = options.duration ?? DEFAULT_MIN_PRESS_DURATION;
  await wait(config, duration);

  await interaction.invokeEventHandler('responderRelease', buildResponderReleaseEvent());

  // External fact: React Native delays `pressOut` until `DEFAULT_MIN_PRESS_DURATION` after press in,
  // measured with `Date.now()`. Real timers can fire slightly early relative to `Date.now()`, so the
  // requested duration is not sufficient here.
  const timeUntilPressOut = DEFAULT_MIN_PRESS_DURATION - measuredDuration;
  if (timeUntilPressOut > 0) {
    await act(() => wait(config, timeUntilPressOut));
  }
}
