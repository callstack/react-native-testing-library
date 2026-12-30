import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { isInstanceMounted } from '../../helpers/component-tree';
import { normalizeEventType } from '../shared/handler';
import { mergeEventProps } from '../shared/merge';
import { buildLayoutNativeEvent, buildScrollNativeEvent } from '../shared/payloads';
import type { EventProps, EventType, LayoutRectangle } from '../shared/types';
import {
  getNativeStateEventProps,
  updateNativeStateFromEvent,
} from '../shared/update-native-state';
import { warnAboutUnmountedElement } from '../shared/warnings';
import { wrapNativeEvent } from './builders/base';
import { buildTouchEvent } from './builders/common';
import { findEventHandler } from './propagation';
import { warnAboutUnhandledEvent } from './warnings';

async function fireEvent(instance: TestInstance, eventType: EventType, ...data: unknown[]) {
  return await fireEventInternal(instance, { type: eventType, data, bubbles: true });
}

fireEvent.changeText = async (instance: TestInstance, text: string) =>
  await fireEvent(instance, 'changeText', text);

fireEvent.press = async (instance: TestInstance, eventProps?: EventProps) => {
  await fireEvent(instance, 'press', mergeEventProps(buildTouchEvent(), eventProps));
};

fireEvent.scroll = async (instance: TestInstance, eventProps?: EventProps) => {
  const nativeEvent = mergeEventProps(
    buildScrollNativeEvent(),
    getNativeStateEventProps(instance, 'scroll'),
  );
  await fireEvent(instance, 'scroll', mergeEventProps(wrapNativeEvent(nativeEvent), eventProps));
};

fireEvent.layout = async (instance: TestInstance, layout?: Partial<LayoutRectangle>) => {
  await fireEventInternal(instance, {
    type: 'layout',
    data: [wrapNativeEvent(buildLayoutNativeEvent(layout))],
    // External fact: React Native sends layout events only to the measured element.
    bubbles: false,
  });
};

type FireEventOptions = {
  type: EventType;
  data: unknown[];
  bubbles: boolean;
};

async function fireEventInternal(instance: TestInstance, options: FireEventOptions) {
  const { type, data, bubbles } = options;
  if (!isInstanceMounted(instance)) {
    warnAboutUnmountedElement(instance, type);
    return;
  }

  const hasUpdatedNativeState = updateNativeStateFromEvent(
    instance,
    normalizeEventType(type),
    data[0],
  );

  const { handler, skippedTargets } = findEventHandler(instance, type, { bubbles });
  if (!handler) {
    warnAboutUnhandledEvent(instance, type, { skippedTargets, hasUpdatedNativeState });
    return;
  }

  let returnValue;
  await act(() => {
    returnValue = handler(...data);
  });

  return returnValue;
}

export { fireEvent };
