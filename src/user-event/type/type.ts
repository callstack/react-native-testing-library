import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import {
  buildBlurEvent,
  buildContentSizeChangeEvent,
  buildEndEditingEvent,
  buildFocusEvent,
  buildKeyPressEvent,
  buildSubmitEditingEvent,
  buildTextSelectionChangeEvent,
} from '../../events/create-event';
import { nativeState } from '../../events/shared/native-state';
import { ErrorWithStack } from '../../helpers/errors';
import { isHostTextInput } from '../../helpers/host-component-names';
import { getTextInputHostProps } from '../../helpers/host-props';
import { getTextInputValue } from '../../helpers/text-input';
import type { TextRange } from '../../types';
import type { UserEventConfig, UserEventInstance } from '../setup';
import {
  Interaction,
  estimateTextContentSize,
  shouldSkipTextInput,
  wait,
  warnAboutUnhandledInteraction,
} from '../utils';
import { removeLastCharacter } from './characters';
import { parseKeys } from './parse-keys';
import { resolveSelection, type SelectionOption, updateSelection } from './selection';

export interface TypeOptions {
  skipPress?: boolean;
  submitEditing?: boolean;
  skipBlur?: boolean;
  selection?: SelectionOption;
}

export async function type(
  this: UserEventInstance,
  instance: TestInstance,
  text: string,
  options?: TypeOptions,
): Promise<void> {
  if (!isHostTextInput(instance)) {
    throw new ErrorWithStack(
      `type() works only with host "TextInput" instances. Passed instance has type "${instance.type}".`,
      type,
    );
  }

  const interaction = new Interaction('type', instance);
  if (shouldSkipTextInput(instance)) {
    interaction.recordSkippedTextInput();
    warnAboutUnhandledInteraction(interaction);
    return;
  }

  const keys = parseKeys(text);

  if (!options?.skipPress) {
    await interaction.dispatchTouchEvent('pressIn');
  }

  await interaction.dispatchEvent('focus', buildFocusEvent());

  if (!options?.skipPress) {
    await wait(this.config);
    await interaction.dispatchTouchEvent('pressOut');
  }

  await typeKeys(instance, keys, {
    config: this.config,
    interaction,
    selectionOption: options?.selection,
  });

  const finalText = getTextInputValue(instance);
  await wait(this.config);

  if (options?.submitEditing) {
    await interaction.dispatchEvent('submitEditing', buildSubmitEditingEvent(finalText));
  }

  if (!options?.skipBlur) {
    await interaction.dispatchEvent('endEditing', buildEndEditingEvent(finalText));
    await interaction.dispatchEvent('blur', buildBlurEvent());
  }

  warnAboutUnhandledInteraction(interaction);
}

type TypeKeysContext = {
  config: UserEventConfig;
  interaction: Interaction;
  selectionOption?: SelectionOption;
};

async function typeKeys(
  instance: TestInstance,
  keys: string[],
  { config, interaction, selectionOption }: TypeKeysContext,
) {
  if (selectionOption !== undefined) {
    await waitForPendingUpdates(config);
  }

  let text = getTextToEdit(instance);
  let selection = resolveSelection(text, selectionOption);
  if (selectionOption !== undefined) {
    await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(selection));
  }

  for (const key of keys) {
    await waitForPendingUpdates(config);

    const previousText = getTextToEdit(instance);
    const previousSelection = updateSelection(selection, text, previousText);
    const proposed = applyKey(previousText, previousSelection, key);
    const isAccepted =
      !isBackspaceBeforeText(previousText, previousSelection, key) &&
      isTextChangeAccepted(instance, proposed.text);
    text = isAccepted ? proposed.text : previousText;
    selection = isAccepted ? proposed.selection : previousSelection;

    await emitTypingEvents(instance, {
      interaction,
      key,
      text,
      selection,
      isAccepted,
    });
  }
}

async function waitForPendingUpdates(config: UserEventConfig) {
  await wait(config);
  // External fact: React renders a state update from a timer in a later task. With fake timers, that
  // task has not run yet. `act()` renders the update now.
  await act(() => undefined);
}

type EmitTypingEventsContext = {
  interaction: Interaction;
  key: string;
  text: string;
  selection: TextRange;
  isAccepted?: boolean;
};

export async function emitTypingEvents(
  instance: TestInstance,
  { interaction, key, text, selection, isAccepted }: EmitTypingEventsContext,
) {
  const isMultiline = instance.props.multiline === true;

  await interaction.dispatchEvent('keyPress', buildKeyPressEvent(key));

  // External fact: at `maxLength`, iOS and React Native Web emit only `keyPress`. Android emits no events.
  const hasReachedMaxLength = isAccepted === false;
  if (hasReachedMaxLength) {
    return;
  }

  nativeState.valueForInstance.set(instance, text);
  interaction.hasUpdatedNativeState = true;

  await interaction.dispatchTextChangeEvent(text, selection);
  await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(selection));

  // External fact: only a multiline `TextInput` emits `contentSizeChange`.
  // https://reactnative.dev/docs/textinput#oncontentsizechange
  if (isMultiline) {
    const contentSize = estimateTextContentSize(text);
    await interaction.dispatchEvent('contentSizeChange', buildContentSizeChangeEvent(contentSize));
  }
}

function getTextToEdit(instance: TestInstance) {
  const value: unknown = getTextInputValue(instance);
  return String(value);
}

function applyKey(text: string, { start, end }: TextRange, key: string) {
  const textBefore = getTextBeforeCursor(text.slice(0, start), key, start !== end);
  const cursor = textBefore.length;
  return { text: textBefore + text.slice(end), selection: { start: cursor, end: cursor } };
}

function getTextBeforeCursor(text: string, key: string, hasSelectedText: boolean) {
  if (key === 'Enter') {
    return `${text}\n`;
  }

  if (key === 'Backspace') {
    return hasSelectedText ? text : removeLastCharacter(text);
  }

  return text + key;
}

function isBackspaceBeforeText(text: string, selection: TextRange, key: string) {
  return key === 'Backspace' && text !== '' && selection.end === 0;
}

function isTextChangeAccepted(instance: TestInstance, text: string) {
  const props = getTextInputHostProps(instance);
  return props.maxLength === undefined || text.length <= props.maxLength;
}
