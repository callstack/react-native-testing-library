import type { TestInstance } from 'test-renderer';

import {
  buildBlurEvent,
  buildEndEditingEvent,
  buildFocusEvent,
  buildTextSelectionChangeEvent,
} from '../events/create-event';
import { ErrorWithStack } from '../helpers/errors';
import { isHostTextInput } from '../helpers/host-component-names';
import { getTextInputValue } from '../helpers/text-input';
import type { UserEventInstance } from './setup';
import { emitTypingEvents } from './type/type';
import { Interaction, shouldSkipTextInput, wait, warnAboutUnhandledInteraction } from './utils';

export async function clear(this: UserEventInstance, instance: TestInstance): Promise<void> {
  if (!isHostTextInput(instance)) {
    throw new ErrorWithStack(
      `clear() only supports host "TextInput" instances. Passed instance has type: "${instance.type}".`,
      clear,
    );
  }

  const interaction = new Interaction('clear', instance);
  if (shouldSkipTextInput(instance)) {
    interaction.recordSkippedTextInput();
    warnAboutUnhandledInteraction(interaction);
    return;
  }

  await interaction.dispatchEvent('focus', buildFocusEvent());

  const textToClear = getTextInputValue(instance);
  const selectionRange = {
    start: 0,
    end: textToClear.length,
  };
  await interaction.dispatchEvent('selectionChange', buildTextSelectionChangeEvent(selectionRange));

  const emptyText = '';
  await wait(this.config);
  await emitTypingEvents(instance, {
    interaction,
    key: 'Backspace',
    text: emptyText,
    selection: { start: 0, end: 0 },
  });

  await wait(this.config);
  await interaction.dispatchEvent('endEditing', buildEndEditingEvent(emptyText));
  await interaction.dispatchEvent('blur', buildBlurEvent());

  warnAboutUnhandledInteraction(interaction);
}
