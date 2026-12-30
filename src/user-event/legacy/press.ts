import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import {
  buildResponderGrantEvent,
  buildResponderReleaseEvent,
} from '../../events/legacy/builders/common';
import { hasPressEventHandler } from '../../events/shared/handler';
import { isPointerEventEnabled } from '../../events/shared/pointer-events';
import { isHostText, isHostTextInput } from '../../helpers/host-component-names';
import { getHostProps } from '../../helpers/host-props';
import type { UserEventConfig } from '../setup';
import type { Interaction } from '../utils';
import { wait } from '../utils';

// Ref: https://github.com/facebook/react-native/blob/50e38cc9f1e6713228a91ad50f426c4f65e65e1a/packages/react-native/Libraries/Pressability/Pressability.js#L264
const DEFAULT_MIN_PRESS_DURATION = 130;
const DEFAULT_LONG_PRESS_DELAY_MS = 500;

export type EmitPressOptions = {
  type: 'press' | 'longPress';
  duration?: number;
};

export async function emitPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  instance: TestInstance,
  options: EmitPressOptions,
) {
  const resolvedOptions =
    options.type === 'longPress'
      ? { ...options, duration: options.duration ?? DEFAULT_LONG_PRESS_DELAY_MS }
      : options;

  const targetKind = findPressTarget(interaction, instance);
  if (targetKind === 'mocked-direct') {
    await emitMockedDirectPressEvents(config, interaction, resolvedOptions);
  } else if (targetKind === 'touch-responder') {
    await emitTouchResponderPressEvents(config, interaction, resolvedOptions);
  }
}

// External fact: the Jest preset mocks `Text` and `TextInput`, so their host elements get
// `onPress*` props. Other host elements never get them, because Pressability changes them into
// responder props.
type PressTargetKind = 'mocked-direct' | 'touch-responder';

function findPressTarget(interaction: Interaction, instance: TestInstance): PressTargetKind | null {
  let current: TestInstance | null = instance;
  while (current != null) {
    if (isEnabledHostElement(current) && hasPressEventHandler(current.props)) {
      interaction.target = current;
      return 'mocked-direct';
    }

    if (isEnabledTouchResponder(current)) {
      interaction.target = current;
      return 'touch-responder';
    }

    const isDisabledOrBlocksTouches =
      hasPressEventHandler(current.props) || Boolean(current.props.onStartShouldSetResponder);
    if (isDisabledOrBlocksTouches) {
      interaction.skippedTargets.push(current);
    }

    current = current.parent;
  }

  return null;
}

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
  const props = getHostProps(instance);
  return isPointerEventEnabled(instance) && props.onStartShouldSetResponder?.();
}

async function emitMockedDirectPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: EmitPressOptions,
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

  if (options.type === 'press') {
    await interaction.dispatchTouchEvent('press');
  }
}

async function emitTouchResponderPressEvents(
  config: UserEventConfig,
  interaction: Interaction,
  options: EmitPressOptions,
) {
  await wait(config);

  await interaction.invokeEventHandler('responderGrant', buildResponderGrantEvent());
  const pressInTime = Date.now();

  const duration = options.duration ?? DEFAULT_MIN_PRESS_DURATION;
  await wait(config, duration);

  const measuredDuration = Date.now() - pressInTime;
  await interaction.invokeEventHandler('responderRelease', buildResponderReleaseEvent());

  // External fact: React Native delays `pressOut` until `DEFAULT_MIN_PRESS_DURATION` after press in,
  // measured with `Date.now()`. Real timers can fire slightly early relative to `Date.now()`, so the
  // requested duration is not sufficient here.
  const timeUntilPressOut = DEFAULT_MIN_PRESS_DURATION - measuredDuration;
  if (timeUntilPressOut > 0) {
    await act(() => wait(config, timeUntilPressOut));
  }
}
