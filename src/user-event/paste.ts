import type { TestInstance } from 'test-renderer';

import {
  buildBlurEvent,
  buildContentSizeChangeEvent,
  buildEndEditingEvent,
  buildFocusEvent,
  buildTextChangeEvent,
  buildTextSelectionChangeEvent,
  isPointerEventEnabled,
  nativeState,
} from '../events';
import { ErrorWithStack } from '../helpers/errors';
import { isHostTextInput } from '../helpers/host-component-names';
import { getTextInputHostProps } from '../helpers/host-props';
import { getTextInputValue, isEditableTextInput } from '../helpers/text-input';
import type { UserEventInstance } from './setup';
import { Interaction, estimateTextContentSize, wait, warnAboutUnhandledInteraction } from './utils';

export async function paste(
  this: UserEventInstance,
  instance: TestInstance,
  text: string,
): Promise<void> {
  if (!isHostTextInput(instance)) {
    throw new ErrorWithStack(
      `paste() only supports host "TextInput" instances. Passed instance has type: "${instance.type}".`,
      paste,
    );
  }

  const interaction = new Interaction('paste', instance);
  if (!isEditableTextInput(instance) || !isPointerEventEnabled(instance)) {
    interaction.skippedTargets.push(instance);
    warnAboutUnhandledInteraction(interaction);
    return;
  }

  await interaction.dispatchEvent('focus', buildFocusEvent());

  const textToClear = getTextInputValue(instance);
  const rangeToClear = { start: 0, end: textToClear.length };
  await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(rangeToClear));

  const pastedText = truncateToMaxLength(instance, text);
  nativeState.valueForInstance.set(instance, pastedText);
  interaction.hasUpdatedNativeState = true;

  const rangeAfter = { start: pastedText.length, end: pastedText.length };
  await interaction.dispatchEvent('change', buildTextChangeEvent(pastedText, rangeAfter));
  await interaction.dispatchEvent('changeText', pastedText);
  await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(rangeAfter));

  const isMultiline = instance.props.multiline === true;
  // External fact: only a multiline `TextInput` emits `contentSizeChange`.
  // https://reactnative.dev/docs/textinput#oncontentsizechange
  if (isMultiline) {
    const contentSize = estimateTextContentSize(pastedText);
    await interaction.dispatchEvent('contentSizeChange', buildContentSizeChangeEvent(contentSize));
  }

  await wait(this.config);
  await interaction.dispatchEvent('endEditing', buildEndEditingEvent(pastedText));
  await interaction.dispatchEvent('blur', buildBlurEvent());

  warnAboutUnhandledInteraction(interaction);
}

function truncateToMaxLength(instance: TestInstance, text: string) {
  const { maxLength } = getTextInputHostProps(instance);
  return maxLength === undefined ? text : text.slice(0, maxLength);
}
