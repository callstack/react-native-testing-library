import type { Fiber, TestInstance } from 'test-renderer';

import { getCurrentFiber } from '../helpers/fiber';
import {
  isHostImage,
  isHostModal,
  isHostScrollView,
  isHostText,
  isHostTextInput,
} from '../helpers/host-component-names';
import { isObject } from '../helpers/object';
import { getEventHandlerFromProps, normalizeEventType } from './handler';
import { isEventEnabled, isTouchResponder } from './is-enabled';
import type { EventHandler } from './types';
import { warnAboutBubblingDirectEvent } from './warnings';

export type FindEventHandlerOptions = {
  bubbles: boolean;
};

type FindEventHandlerResult = {
  handler: EventHandler | null;
  skippedTargets: TestInstance[];
};

export function findEventHandler(
  instance: TestInstance,
  eventType: string,
  options: FindEventHandlerOptions,
): FindEventHandlerResult {
  if (!options.bubbles) {
    const handler = getEventHandlerFromProps(instance.props, eventType, {
      matchUnprefixedName: true,
    });
    return { handler: handler ?? null, skippedTargets: [] };
  }

  const { owner, skippedTargets } = findBubblingHandlerOwner(instance, eventType, undefined, []);
  if (!owner) {
    return { handler: null, skippedTargets };
  }

  if (owner.instance !== instance && isDirectEvent(owner.instance, normalizeEventType(eventType))) {
    warnAboutBubblingDirectEvent(eventType, owner.instance);
  }

  return { handler: owner.handler, skippedTargets };
}

type HandlerOwner = {
  handler: EventHandler;
  instance: TestInstance;
};

type FindHandlerOwnerResult = {
  owner: HandlerOwner | null;
  skippedTargets: TestInstance[];
};

function findBubblingHandlerOwner(
  instance: TestInstance,
  eventType: string,
  nearestTouchResponder: TestInstance | undefined,
  skippedTargets: TestInstance[],
): FindHandlerOwnerResult {
  const touchResponder = isTouchResponder(instance) ? instance : nearestTouchResponder;

  const handler =
    getEventHandlerFromProps(instance.props, eventType, { matchUnprefixedName: true }) ??
    findEventHandlerFromFiber(instance.unstable_fiber, eventType);
  if (handler) {
    if (isEventEnabled(instance, normalizeEventType(eventType), touchResponder)) {
      return { owner: { handler, instance }, skippedTargets };
    }

    addIfMissing(skippedTargets, touchResponder ?? instance);
  }

  if (instance.parent === null) {
    return { owner: null, skippedTargets };
  }

  return findBubblingHandlerOwner(instance.parent, eventType, touchResponder, skippedTargets);
}

function addIfMissing<T>(items: T[], item: T) {
  if (!items.includes(item)) {
    items.push(item);
  }
}

// External fact: React Native sends direct events only to the host element that emits them. The type of
// the host element controls which events are direct.
const COMMON_DIRECT_EVENTS = [
  'layout',
  'accessibilityAction',
  'accessibilityTap',
  'magicTap',
  'accessibilityEscape',
];
const TEXT_DIRECT_EVENTS = ['textLayout'];
const TEXT_INPUT_DIRECT_EVENTS = ['scroll', 'selectionChange', 'contentSizeChange'];
const IMAGE_DIRECT_EVENTS = ['loadStart', 'progress', 'partialLoad', 'load', 'error', 'loadEnd'];
const SCROLL_VIEW_DIRECT_EVENTS = [
  'scroll',
  'scrollBeginDrag',
  'scrollEndDrag',
  'momentumScrollBegin',
  'momentumScrollEnd',
  'scrollToTop',
  'refresh',
  'contentSizeChange',
];
const MODAL_DIRECT_EVENTS = ['requestClose', 'show', 'dismiss', 'orientationChange'];

function isDirectEvent(instance: TestInstance, eventType: string) {
  if (COMMON_DIRECT_EVENTS.includes(eventType)) {
    return true;
  }

  if (isHostText(instance)) {
    return TEXT_DIRECT_EVENTS.includes(eventType);
  }

  if (isHostTextInput(instance)) {
    return TEXT_INPUT_DIRECT_EVENTS.includes(eventType);
  }

  if (isHostImage(instance)) {
    return IMAGE_DIRECT_EVENTS.includes(eventType);
  }

  if (isHostScrollView(instance)) {
    return SCROLL_VIEW_DIRECT_EVENTS.includes(eventType);
  }

  if (isHostModal(instance)) {
    return MODAL_DIRECT_EVENTS.includes(eventType);
  }

  return false;
}

function findEventHandlerFromFiber(fiber: Fiber | null, eventType: string): EventHandler | null {
  if (fiber === null) {
    return null;
  }

  const currentFiber = getCurrentFiber(fiber);

  const props: unknown = currentFiber.memoizedProps;
  const isContainerFiber = !props;
  if (isContainerFiber) {
    return null;
  }

  const handler =
    isObject(props) && getEventHandlerFromProps(props, eventType, { matchUnprefixedName: true });
  if (handler) {
    return handler;
  }

  const parentFiber = currentFiber.return;
  const isHostParent = typeof parentFiber?.type === 'string';
  return isHostParent ? null : findEventHandlerFromFiber(parentFiber, eventType);
}
