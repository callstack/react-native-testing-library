import redent from 'redent';
import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import { computeAriaDisabled } from '../../helpers/accessibility';
import { formatElement, formatJson } from '../../helpers/format-element';
import { isHostTextInput } from '../../helpers/host-component-names';
import { logger } from '../../helpers/logger';
import { isEditableTextInput } from '../../helpers/text-input';
import { getEventHandlerName, normalizeEventType } from '../shared/handler';
import { getPointerEventsBlocker, isEventBlockableByPointerEvents } from './is-enabled';

type UnhandledEventInfo = {
  skippedTargets: TestInstance[];
  hasUpdatedNativeState: boolean;
};

export type EventWarning = {
  message: string;
  elements: TestInstance[];
  pointerEventsBlockers?: TestInstance[];
};

export function warnAboutUnhandledEvent(
  instance: TestInstance,
  eventType: string,
  info: UnhandledEventInfo,
) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  const warning = getUnhandledEventWarning(instance, eventType, info);
  if (warning != null) {
    logEventWarning(warning);
  }
}

export function warnAboutUnmountedElement(instance: TestInstance, eventType: string) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  logEventWarning({
    message: `Cannot fire the "${eventType}" event on an unmounted element. ${UNMOUNTED_ELEMENT_HINT}`,
    elements: [instance],
  });
}

export const UNMOUNTED_ELEMENT_HINT = 'Query the element again after the update that removed it.';

export function warnAboutBubblingDirectEvent(eventType: string, owner: TestInstance) {
  logger.warn(
    `fireEvent: "${eventType}" does not bubble in React Native. fireEvent will stop bubbling it in the next major version. ` +
      `Fire it on:\n\n${redent(formatElement(owner), 2)}`,
  );
}

export function logEventWarning({ message, elements, pointerEventsBlockers = [] }: EventWarning) {
  const header =
    `${message}\n` +
    'If this is intentional, you can disable this warning via `configure({ eventDiagnostics: false })`.';
  const elementBlocks = elements
    .map((element) => element.toJSON())
    .filter((json) => json != null)
    .map((json) => redent(formatJson(json), 2));
  const blockersWithoutChildren = [...new Set(pointerEventsBlockers)].map((blocker) =>
    redent(formatElement(blocker), 2),
  );
  const blockerSection =
    blockersWithoutChildren.length > 0 ? ['Blocked by:', ...blockersWithoutChildren] : [];
  logger.warn([header, ...elementBlocks, ...blockerSection].join('\n\n'));
}

export function getPointerEventsBlockedTargets(
  targets: TestInstance[],
): Pick<EventWarning, 'elements' | 'pointerEventsBlockers'> | null {
  const elements: TestInstance[] = [];
  const pointerEventsBlockers: TestInstance[] = [];
  for (const target of targets) {
    const blocker = getPointerEventsBlocker(target);
    if (blocker != null) {
      elements.push(target);
      pointerEventsBlockers.push(blocker);
    }
  }

  return elements.length > 0 ? { elements, pointerEventsBlockers } : null;
}

export function formatDisabledTargets(targets: TestInstance[]): string {
  if (targets.every((target) => isHostTextInput(target) && !isEditableTextInput(target))) {
    return targets.length === 1 ? 'a non-editable TextInput' : 'non-editable TextInputs';
  }

  return targets.length === 1 ? 'a disabled element' : 'disabled elements';
}

function getUnhandledEventWarning(
  instance: TestInstance,
  eventType: string,
  { skippedTargets, hasUpdatedNativeState }: UnhandledEventInfo,
): EventWarning | null {
  if (skippedTargets.length === 0) {
    if (hasUpdatedNativeState) {
      return null;
    }

    const handlerName = getEventHandlerName(eventType);
    return {
      message: `No "${handlerName}" handler found on the element or its ancestors.`,
      elements: [instance],
    };
  }

  const blocked = isEventBlockableByPointerEvents(normalizeEventType(eventType))
    ? getPointerEventsBlockedTargets(skippedTargets)
    : null;
  if (blocked != null) {
    return {
      message:
        blocked.elements.length === 1
          ? `Cannot fire the "${eventType}" event on an element blocked by pointerEvents.`
          : `Cannot fire the "${eventType}" event on elements blocked by pointerEvents.`,
      ...blocked,
    };
  }

  const disabledTargets = skippedTargets.filter(computeAriaDisabled);
  const isOnlyDeclinedByResponders = disabledTargets.length === 0;
  if (isOnlyDeclinedByResponders) {
    return null;
  }

  return {
    message: `Cannot fire the "${eventType}" event on ${formatDisabledTargets(disabledTargets)}.`,
    elements: disabledTargets,
  };
}
