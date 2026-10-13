import type { TestInstance } from 'test-renderer';

import {
  buildBlurEvent,
  buildContentSizeChangeEvent,
  buildEndEditingEvent,
  buildFocusEvent,
  buildTextChangeEvent,
  buildTextSelectionChangeEvent,
} from '../events/create-event';
import { nativeState } from '../events/shared/native-state';
import { isPointerEventEnabled } from '../events/shared/pointer-events';
import { ErrorWithStack } from '../helpers/errors';
import { isHostTextInput } from '../helpers/host-component-names';
import { getTextInputHostProps } from '../helpers/host-props';
import { getTextInputValue, isEditableTextInput } from '../helpers/text-input';
import type { UserEventInstance } from './setup';
import { Interaction, estimateTextContentSize, wait, warnAboutUnhandledInteraction } from './utils';

const SPLIT_CHARACTER_AT_END = /\p{Surrogate}$/u;

export async function paste(
  this: UserEventInstance,
  instance: TestInstance,
  clipboardText: string,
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

  const { maxLength } = getTextInputHostProps(instance);
  const text = clipboardText.slice(0, maxLength ?? undefined).replace(SPLIT_CHARACTER_AT_END, '');
  nativeState.valueForInstance.set(instance, text);
  interaction.hasUpdatedNativeState = true;

  const rangeAfter = { start: text.length, end: text.length };
  await interaction.dispatchEvent('change', buildTextChangeEvent(text, rangeAfter));
  await interaction.invokeEventHandler('changeText', text);
  await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(rangeAfter));

  const isMultiline = instance.props.multiline === true;
  // External fact: only a multiline `TextInput` emits `contentSizeChange`.
  // https://reactnative.dev/docs/textinput#oncontentsizechange
  if (isMultiline) {
    const contentSize = estimateTextContentSize(text);
    await interaction.dispatchEvent('contentSizeChange', buildContentSizeChangeEvent(contentSize));
  }

  await wait(this.config);
  await interaction.dispatchEvent('endEditing', buildEndEditingEvent(text));
  await interaction.dispatchEvent('blur', buildBlurEvent());

  warnAboutUnhandledInteraction(interaction);
}
