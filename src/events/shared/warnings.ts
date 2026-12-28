import redent from 'redent';
import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import { computeAriaDisabled } from '../../helpers/accessibility';
import { formatElement, formatJson } from '../../helpers/format-element';
import { isHostTextInput } from '../../helpers/host-component-names';
import { logger } from '../../helpers/logger';
import { isEditableTextInput } from '../../helpers/text-input';
import { getPointerEventsBlocker } from './pointer-events';

export type EventWarning = {
  message: string;
  elements: TestInstance[];
  pointerEventsBlockers?: TestInstance[];
  displayNoneBlockers?: TestInstance[];
};

export function logEventWarning({
  message,
  elements,
  pointerEventsBlockers = [],
  displayNoneBlockers = [],
}: EventWarning) {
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
  const hidersWithoutChildren = [...new Set(displayNoneBlockers)].map((hider) =>
    redent(formatElement(hider), 2),
  );
  const hiderSection =
    hidersWithoutChildren.length > 0 ? ['Hidden by:', ...hidersWithoutChildren] : [];
  logger.warn([header, ...elementBlocks, ...hiderSection, ...blockerSection].join('\n\n'));
}

export const UNMOUNTED_ELEMENT_HINT = 'Query the element again after the update that removed it.';

export function warnAboutUnmountedElement(instance: TestInstance, eventType: string) {
  if (!getConfig().eventDiagnostics) {
    return;
  }

  logEventWarning({
    message: `Cannot fire the "${eventType}" event on an unmounted element. ${UNMOUNTED_ELEMENT_HINT}`,
    elements: [instance],
  });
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

export type PressBlockedReason =
  | { kind: 'displayNone'; displayNoneBlocker: TestInstance }
  | ({ kind: 'pointerEvents' } & Pick<EventWarning, 'elements' | 'pointerEventsBlockers'>)
  | { kind: 'disabled'; elements: TestInstance[] };

export function getPressBlockedReason(
  skippedTargets: TestInstance[],
  displayNoneBlocker: TestInstance | null,
): PressBlockedReason | null {
  if (displayNoneBlocker != null) {
    return { kind: 'displayNone', displayNoneBlocker };
  }

  const blocked = getPointerEventsBlockedTargets(skippedTargets);
  if (blocked != null) {
    return { kind: 'pointerEvents', ...blocked };
  }

  const disabledTargets = skippedTargets.filter(computeAriaDisabled);
  if (disabledTargets.length > 0) {
    return { kind: 'disabled', elements: disabledTargets };
  }

  return null;
}

export function formatDisabledTargets(targets: TestInstance[]): string {
  if (targets.every((target) => isHostTextInput(target) && !isEditableTextInput(target))) {
    return targets.length === 1 ? 'a non-editable TextInput' : 'non-editable TextInputs';
  }

  return targets.length === 1 ? 'a disabled element' : 'disabled elements';
}
