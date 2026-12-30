import { getEventHandlerByEventType } from '../shared/handler';
import type { DispatchOptions } from './dispatch';

// External fact: on a device, `TextInput` calls `onChangeText(text)` from its own `onChange`
// handler. Ancestors get the bubbling `onChange`, but never `onChangeText`.
export function getTextChangeDispatchOptions(text: string): DispatchOptions {
  return {
    afterTargetHandler: (target) => {
      const onChangeText = getEventHandlerByEventType(target.props, 'changeText');
      onChangeText?.(text);
      return onChangeText != null;
    },
  };
}
