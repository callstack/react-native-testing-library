import type { TestInstance } from 'test-renderer';

import { findClosestInstance } from '../../helpers/component-tree';
import { isHostSwitch, isHostTextInput } from '../../helpers/host-component-names';
import { isEditableTextInput } from '../../helpers/text-input';
import type { CreateEventInit } from './event';
import { getDisplayNoneBlocker, getTouchPath } from './pressability';

// External fact: a device emits these events from the view that its hit testing finds. Pointer
// capture events go to the capturing view instead.
const HIT_TESTED_EVENT_TYPES = new Set([
  'click',
  'pointerCancel',
  'pointerDown',
  'pointerEnter',
  'pointerLeave',
  'pointerMove',
  'pointerOut',
  'pointerOver',
  'pointerUp',
  'touchCancel',
  'touchEnd',
  'touchMove',
  'touchStart',
]);

// External fact: a non-editable `TextInput` cannot get focus, so it does not emit these events. iOS
// still emits `selectionChange` for a non-editable multiline `TextInput`.
const TEXT_EDITING_EVENT_TYPES = new Set([
  'blur',
  'change',
  'changeSync',
  'endEditing',
  'focus',
  'insertInputSuggestion',
  'keyPress',
  'keyPressSync',
  'submitEditing',
]);

export type DroppedEventReason =
  | { kind: 'displayNone'; displayNoneBlocker: TestInstance }
  | { kind: 'pointerEvents' }
  | { kind: 'nonEditable'; textInput: TestInstance }
  | { kind: 'disabledSwitch' };

export type EmittingTargetResult =
  | { target: TestInstance; droppedReason?: never }
  | { target: null; droppedReason: DroppedEventReason };

// External fact: on iOS, only Pressability checks `disabled`, so raw touch events still reach a
// disabled view. On Android, a disabled view is never the hit target, so the touch goes to its
// ancestors.
export function getEmittingTarget(
  target: TestInstance,
  eventType: string,
  init: CreateEventInit,
): EmittingTargetResult {
  if (init.dispatch != null) {
    return { target };
  }

  if (HIT_TESTED_EVENT_TYPES.has(eventType)) {
    const hitTarget = getTouchPath(target)[0];
    if (hitTarget != null) {
      return { target: hitTarget };
    }

    const displayNoneBlocker = getDisplayNoneBlocker(target);
    return {
      target: null,
      droppedReason:
        displayNoneBlocker != null
          ? { kind: 'displayNone', displayNoneBlocker }
          : { kind: 'pointerEvents' },
    };
  }

  if (TEXT_EDITING_EVENT_TYPES.has(eventType)) {
    const textInput = findClosestInstance(target, isHostTextInput);
    if (textInput != null) {
      return isEditableTextInput(textInput)
        ? { target: textInput }
        : { target: null, droppedReason: { kind: 'nonEditable', textInput } };
    }
  }

  if (eventType === 'change' && isDisabledSwitch(target)) {
    return { target: null, droppedReason: { kind: 'disabledSwitch' } };
  }

  return { target };
}

// External fact: on Android, `Switch` renders a host `AndroidSwitch`, and passes `enabled` instead of
// `disabled`.
function isDisabledSwitch(instance: TestInstance): boolean {
  return instance.type === 'AndroidSwitch'
    ? instance.props.enabled === false
    : isHostSwitch(instance) && instance.props.disabled === true;
}
