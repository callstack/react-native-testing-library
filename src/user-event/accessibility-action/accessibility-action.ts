import type { TestInstance } from 'test-renderer';

import { buildAccessibilityActionEvent } from '../../events/create-event';
import { computeAriaDisabled } from '../../helpers/accessibility';
import { isTestInstance } from '../../helpers/component-tree';
import { ErrorWithStack } from '../../helpers/errors';
import { getHostProps } from '../../helpers/host-props';
import type { StringWithAutocomplete } from '../../types';
import type { UserEventInstance } from '../setup';
import { Interaction, warnAboutUnhandledInteraction } from '../utils';

/**
 * Standard accessibility action names recognized by React Native (`activate`,
 * `increment`, `decrement`, `longpress`, `magicTap`, `escape`, `expand`,
 * `collapse`). Custom action names are supported as well, hence the `string`
 * fallback.
 *
 * @see https://reactnative.dev/docs/accessibility#accessibility-actions
 */
export type AccessibilityActionName = StringWithAutocomplete<
  | 'activate'
  | 'increment'
  | 'decrement'
  | 'longpress'
  | 'magicTap'
  | 'escape'
  | 'expand'
  | 'collapse'
>;

export async function accessibilityAction(
  this: UserEventInstance,
  instance: TestInstance,
  actionName: AccessibilityActionName,
): Promise<void> {
  if (!isTestInstance(instance)) {
    throw new ErrorWithStack(
      `accessibilityAction() works only with host instances.`,
      accessibilityAction,
    );
  }

  const props = getHostProps(instance);
  const actions = props.accessibilityActions;

  if (!actions?.length) {
    throw new ErrorWithStack(
      `The element has no accessibility actions. Add them using the "accessibilityActions" prop.`,
      accessibilityAction,
    );
  }

  if (!actions.some((action) => action.name === actionName)) {
    const available = actions.map((action) => `"${action.name}"`).join(', ');
    throw new ErrorWithStack(
      `The element has no "${actionName}" accessibility action. Available actions: ${available}.`,
      accessibilityAction,
    );
  }

  if (computeAriaDisabled(instance)) {
    throw new ErrorWithStack(
      `Cannot trigger the "${actionName}" accessibility action on a disabled element.`,
      accessibilityAction,
    );
  }

  const interaction = new Interaction('accessibilityAction', instance);
  await interaction.dispatchEvent('accessibilityAction', buildAccessibilityActionEvent(actionName));
  warnAboutUnhandledInteraction(interaction);
}
