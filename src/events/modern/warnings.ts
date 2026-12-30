import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import { getEventHandlerName } from '../shared/handler';
import type { EventWarning } from '../shared/warnings';
import {
  formatDisabledTargets,
  getPointerEventsBlockedTargets,
  getPressBlockedReason,
  logEventWarning,
} from '../shared/warnings';
import type { DroppedEventReason } from './emitting-target';
import type { EventTypeConfig, PressabilityEventType } from './event-types';
import { getPressDiagnostics, type TouchResponder } from './pressability';

export function warnAboutDroppedEvent(
  instance: TestInstance,
  eventType: string,
  reason: DroppedEventReason,
  reportedEventType: string = eventType,
) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  const warning = getDroppedEventWarning(instance, reason, reportedEventType);
  if (warning != null) {
    logEventWarning(warning);
  }
}

export function warnAboutUnhandledEvent(
  target: TestInstance,
  typeConfig: EventTypeConfig,
  handlerName: string = typeConfig.handlerName,
) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  logEventWarning({
    message:
      typeConfig.kind === 'direct'
        ? `No "${handlerName}" handler found on the element.`
        : `No "${handlerName}" handler found on the element or its ancestors.`,
    elements: [target],
  });
}

export function warnAboutUnhandledPressabilityEvent(
  instance: TestInstance,
  eventType: PressabilityEventType,
  responder: TouchResponder | null,
) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  const warning = getUnhandledPressabilityEventWarning(instance, eventType, responder);
  if (warning != null) {
    logEventWarning(warning);
  }
}

function getDroppedEventWarning(
  instance: TestInstance,
  reason: DroppedEventReason,
  reportedEventType: string,
): EventWarning | null {
  switch (reason.kind) {
    case 'displayNone':
      return getDisplayNoneWarning(instance, reportedEventType, reason.displayNoneBlocker);
    case 'pointerEvents':
      return getPointerEventsWarning([instance], reportedEventType);
    case 'nonEditable':
      return getDisabledWarning([reason.textInput], reportedEventType);
    case 'disabledSwitch':
      return getDisabledWarning([instance], reportedEventType);
  }
}

function getUnhandledPressabilityEventWarning(
  instance: TestInstance,
  eventType: PressabilityEventType,
  responder: TouchResponder | null,
): EventWarning | null {
  const { displayNoneBlocker, skippedTargets, capturingResponder } = getPressDiagnostics(
    instance,
    responder,
  );
  if (responder?.kind === 'responderHandlers' && capturingResponder == null) {
    return getResponderWithoutPressabilityWarning(responder.instance, eventType);
  }

  const blockedReason = getPressBlockedReason(skippedTargets, displayNoneBlocker);
  switch (blockedReason?.kind) {
    case 'displayNone':
      return getDisplayNoneWarning(instance, eventType, blockedReason.displayNoneBlocker);
    case 'pointerEvents':
      return getPointerEventsWarningMessage(blockedReason, eventType);
    case 'disabled':
      return getDisabledWarning(blockedReason.elements, eventType);
    case undefined:
      break;
  }

  if (capturingResponder != null) {
    return {
      message:
        `Cannot fire the "${eventType}" event, as an ancestor captures the touch with ` +
        `"onStartShouldSetResponderCapture".`,
      elements: skippedTargets,
      touchCapturers: [capturingResponder],
    };
  }

  const handlerName = getEventHandlerName(eventType);
  if (responder != null) {
    return {
      message: `No "${handlerName}" handler found on the touch responder.`,
      elements: [responder.instance],
    };
  }

  if (skippedTargets.length > 0) {
    return null;
  }

  return {
    message: `No "${handlerName}" handler found on the element or its ancestors.`,
    elements: [instance],
  };
}

function getResponderWithoutPressabilityWarning(
  responder: TestInstance,
  eventType: PressabilityEventType,
): EventWarning {
  const alternative = eventType === 'longPress' ? 'userEvent.longPress()' : 'userEvent.press()';
  return {
    message:
      `Cannot fire the "${eventType}" event on an element that handles touches with its own ` +
      `responder handlers. Use ${alternative} instead.`,
    elements: [responder],
  };
}

function getDisplayNoneWarning(
  instance: TestInstance,
  eventType: string,
  displayNoneBlocker: TestInstance,
): EventWarning {
  return {
    message: `Cannot fire the "${eventType}" event on an element hidden by display: none.`,
    elements: [instance],
    displayNoneBlockers: [displayNoneBlocker],
  };
}

function getPointerEventsWarning(targets: TestInstance[], eventType: string): EventWarning | null {
  const blocked = getPointerEventsBlockedTargets(targets);
  return blocked != null ? getPointerEventsWarningMessage(blocked, eventType) : null;
}

function getPointerEventsWarningMessage(
  blocked: Pick<EventWarning, 'elements' | 'pointerEventsBlockers'>,
  eventType: string,
): EventWarning {
  return {
    message:
      blocked.elements.length === 1
        ? `Cannot fire the "${eventType}" event on an element blocked by pointerEvents.`
        : `Cannot fire the "${eventType}" event on elements blocked by pointerEvents.`,
    elements: blocked.elements,
    pointerEventsBlockers: blocked.pointerEventsBlockers,
  };
}

function getDisabledWarning(targets: TestInstance[], eventType: string): EventWarning {
  return {
    message: `Cannot fire the "${eventType}" event on ${formatDisabledTargets(targets)}.`,
    elements: targets,
  };
}
