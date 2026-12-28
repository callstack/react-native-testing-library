import type { TestInstance } from 'test-renderer';

import { isHostTextInput } from '../../helpers/host-component-names';
import { getHostProps } from '../../helpers/host-props';
import { isEditableTextInput } from '../../helpers/text-input';
import { isPointerEventEnabled } from '../shared/pointer-events';

export function isTouchResponder(instance: TestInstance) {
  return Boolean(instance.props.onStartShouldSetResponder) || isHostTextInput(instance);
}

const EVENTS_AFFECTED_BY_POINTER_EVENTS = ['press'];

export function isEventBlockableByPointerEvents(unprefixedEventType: string): boolean {
  return EVENTS_AFFECTED_BY_POINTER_EVENTS.includes(unprefixedEventType);
}

const TEXT_INPUT_EVENTS_IGNORING_EDITABLE = ['contentSizeChange', 'layout', 'scroll'];

// External fact: a device sends raw touch events to every ancestor of the touched view, whether or not
// a touch responder accepts the touch.
const TOUCH_EVENTS_IGNORING_RESPONDER = ['touchStart', 'touchMove', 'touchEnd', 'touchCancel'];

export function isEventEnabled(
  instance: TestInstance,
  unprefixedEventType: string,
  nearestTouchResponder?: TestInstance,
) {
  if (nearestTouchResponder != null && isHostTextInput(nearestTouchResponder)) {
    return (
      isEditableTextInput(nearestTouchResponder) ||
      TEXT_INPUT_EVENTS_IGNORING_EDITABLE.includes(unprefixedEventType)
    );
  }

  if (isEventBlockableByPointerEvents(unprefixedEventType) && !isPointerEventEnabled(instance)) {
    return false;
  }

  if (TOUCH_EVENTS_IGNORING_RESPONDER.includes(unprefixedEventType)) {
    return true;
  }

  const responderProps = nearestTouchResponder && getHostProps(nearestTouchResponder);
  const touchStart = responderProps?.onStartShouldSetResponder?.();
  const touchMove = responderProps?.onMoveShouldSetResponder?.();
  if (touchStart || touchMove) {
    return true;
  }

  return touchStart === undefined && touchMove === undefined;
}
