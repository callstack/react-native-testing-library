import * as React from 'react';
import type { TextInputProps } from 'react-native';
import {
  FlatList,
  Image,
  ImageBackground,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { TestInstance } from 'test-renderer';

import { fireEvent, render, screen, userEvent } from '../..';
import { configure } from '../../config';
import { _console, logger } from '../../helpers/logger';
import {
  TouchableHighlight,
  TouchableNativeFeedback,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from '../../test-utils/deprecated-components';
import {
  isModernEventSystem as isModern,
  runInLegacyEventSystem,
} from '../../test-utils/event-system';
import { SyntheticEvent } from '../modern/event';
import { getEventHandlerName } from '../shared/handler';
import { nativeState } from '../shared/native-state';
import { buildScrollNativeEvent } from '../shared/payloads';

const emptyEvent = { nativeEvent: {} };
const layoutEvent = { nativeEvent: { layout: { width: 100, height: 100 } } };
const verticalScrollEvent = { nativeEvent: { contentOffset: { y: 200 } } };
const horizontalScrollEvent = { nativeEvent: { contentOffset: { x: 50 } } };
const pressEventData = { nativeEvent: { pageX: 20, pageY: 30 } };
const anySyntheticEvent = expect.any(SyntheticEvent);

const defaultTouch = {
  identifier: 0,
  locationX: 0,
  locationY: 0,
  pageX: 0,
  pageY: 0,
  target: 0,
  timestamp: expect.any(Number),
};
const defaultTouchPayload = { ...defaultTouch, changedTouches: [], touches: [] };

function getTouchPayload(isTouchStart: boolean, touchProps?: object) {
  const touch = { ...defaultTouch, ...touchProps };
  return { ...touch, changedTouches: [touch], touches: isTouchStart ? [touch] : [] };
}

beforeEach(() => {
  jest.spyOn(Date, 'now').mockImplementation(() => 100100100100);
});

async function getErrorMessage(promise: Promise<unknown>) {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
}

test('fireEvent sets event type (legacy: passes the event object as given)', async () => {
  const onFocus = jest.fn();
  await render(<TextInput testID="input" onFocus={onFocus} />);

  await fireEvent(screen.getByTestId('input'), 'focus', emptyEvent);

  // External fact: in React Native, handlers receive an event with a type.
  expect(onFocus.mock.calls[0][0].type).toBe(isModern() ? 'focus' : undefined);
});

test('fireEvent does not call handler props without the "on" prefix (legacy: calls them for unprefixed event names)', async () => {
  const press = jest.fn();
  // @ts-expect-error Intentionally passing such props
  await render(<View testID="view" press={press} />);

  // External fact: in React Native, only Pressability calls press callbacks.
  await fireEvent(screen.getByTestId('view'), 'press', emptyEvent);
  expect(press).toHaveBeenCalledTimes(isModern() ? 0 : 1);
});

describe('"on" prefixed event types', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  function getDeprecationWarnings() {
    return warnSpy.mock.calls
      .map(([message]) => String(message))
      .filter((message) => message.includes('"on" prefix'));
  }

  test.each([
    ['onPress', 'press', (onPress: jest.Mock) => <Pressable testID="target" onPress={onPress} />],
    [
      'onPressIn',
      'pressIn',
      (onPressIn: jest.Mock) => <Pressable testID="target" onPressIn={onPressIn} />,
    ],
    ['onFocus', 'focus', (onFocus: jest.Mock) => <TextInput testID="target" onFocus={onFocus} />],
    ['onLayout', 'layout', (onLayout: jest.Mock) => <View testID="target" onLayout={onLayout} />],
  ])(
    'fires "%s" as "%s" with a deprecation warning (legacy: no warning)',
    async (eventType, unprefixedType, ui) => {
      const handler = jest.fn();
      await render(ui(handler));

      await fireEvent(screen.getByTestId('target'), eventType, emptyEvent);

      expect(handler).toHaveBeenCalledTimes(1);
      const message =
        `Passing event types with the "on" prefix ("${eventType}") to fireEvent is deprecated and ` +
        'will be removed in the next major release. ' +
        `Use "${unprefixedType}" instead, e.g. fireEvent(element, '${unprefixedType}', { nativeEvent: {} }).`;
      const warning = expect.stringContaining(message);
      expect(getDeprecationWarnings()).toEqual(isModern() ? [warning] : []);
    },
  );

  test('fires a custom event type with dispatch, with a deprecation warning (legacy: no warning)', async () => {
    const onPageSelected = jest.fn();
    await render(React.createElement('RNCViewPager', { testID: 'pager', onPageSelected }));
    const event = { nativeEvent: { position: 2 }, dispatch: 'direct' };

    await fireEvent(screen.getByTestId('pager'), 'onPageSelected', event);

    expect(onPageSelected.mock.calls).toEqual([[isModern() ? anySyntheticEvent : event]]);
    expect(onPageSelected.mock.calls[0][0].nativeEvent).toEqual({ position: 2 });
    expect(getDeprecationWarnings()).toHaveLength(isModern() ? 1 : 0);
  });

  test('warns when the call throws (legacy: no warning)', async () => {
    await render(<TextInput testID="input" />);

    const error = await getErrorMessage(
      fireEvent(screen.getByTestId('input'), 'onChangeText', 'new text'),
    );

    expect(error).toBe(
      isModern()
        ? `Unable to fire a "changeText" event. React Native doesn't dispatch "changeText" natively. Use fireEvent.changeText() or userEvent.type() instead.`
        : undefined,
    );
    expect(getDeprecationWarnings()).toHaveLength(isModern() ? 1 : 0);
  });

  test('accepts event types starting with "on" but without the "on" prefix, without a warning', async () => {
    const onOnline = jest.fn();
    await render(React.createElement('RNCNetInfo', { testID: 'net', onOnline }));

    await fireEvent(screen.getByTestId('net'), 'online', { nativeEvent: {}, dispatch: 'direct' });

    expect(onOnline).toHaveBeenCalledTimes(1);
    expect(getDeprecationWarnings()).toHaveLength(0);
  });
});

describe('legacy event system', () => {
  runInLegacyEventSystem();

  test('"on" prefixed event type does not call handler props without the "on" prefix', async () => {
    const press = jest.fn();
    const testOnlyPress = jest.fn();
    // @ts-expect-error Intentionally passing such props
    await render(<View testID="view" press={press} testOnly_press={testOnlyPress} />);

    await fireEvent(screen.getByTestId('view'), 'onPress', emptyEvent);

    expect(press).not.toHaveBeenCalled();
    expect(testOnlyPress).not.toHaveBeenCalled();
  });

  test('prefers an unprefixed handler prop to a testOnly_ prop', async () => {
    const press = jest.fn();
    const testOnlyOnPress = jest.fn();
    // @ts-expect-error Intentionally passing such props
    await render(<View testID="view" press={press} testOnly_onPress={testOnlyOnPress} />);

    await fireEvent.press(screen.getByTestId('view'));

    expect(press).toHaveBeenCalledTimes(1);
    expect(testOnlyOnPress).not.toHaveBeenCalled();
  });

  test('change event does not change the text that userEvent.type() continues from', async () => {
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);
    const input = screen.getByTestId('input');

    await fireEvent(input, 'change', { nativeEvent: { text: 'abc' } });
    await userEvent.type(input, 'z');

    expect(onChangeText.mock.calls).toEqual([['z']]);
  });

  test('returns promises that are assignable to Promise<void>', async () => {
    const onChangeText = jest.fn();
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} onFocus={onFocus} />);
    const input = screen.getByTestId('input');
    const changeText = (text: string): Promise<void> => fireEvent.changeText(input, text);
    const focus = (): Promise<void> => fireEvent(input, 'focus');

    await changeText('Hello');
    await focus();

    expect(onChangeText).toHaveBeenCalledWith('Hello');
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  test('onScroll updates native state', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent(scrollView, 'onScroll', verticalScrollEvent);

    expect(onScroll.mock.calls).toEqual([[verticalScrollEvent]]);
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({ x: 0, y: 200 });
  });

  test.each([
    ['onLayout', (onLayout: jest.Mock) => <View onLayout={onLayout} />],
    [
      'onMomentumScrollEnd',
      (onMomentumScrollEnd: jest.Mock) => <ScrollView onMomentumScrollEnd={onMomentumScrollEnd} />,
    ],
  ])('%s bubbles with a warning, as unprefixed direct events do', async (eventType, ui) => {
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    const handler = jest.fn();
    await render(React.cloneElement(ui(handler), {}, <View testID="child" />));

    await fireEvent(screen.getByTestId('child'), eventType, emptyEvent);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});

test('fireEvent passes event data to handler', async () => {
  const onPress = jest.fn();
  await render(<Pressable testID="btn" onPress={onPress} />);
  await fireEvent.press(screen.getByTestId('btn'), pressEventData);
  expect(onPress.mock.calls[0][0]).toMatchObject(pressEventData);
});

test('fireEvent throws with more than one event argument (legacy: passes them all to the handler)', async () => {
  const handlePress = jest.fn();
  await render(<Pressable testID="btn" onPress={handlePress} />);
  const error = await getErrorMessage(
    fireEvent(screen.getByTestId('btn'), 'press', 'param1', 'param2', 'param3'),
  );
  // External fact: in React Native, handlers receive a single event.
  expect(error).toBe(
    isModern()
      ? 'Unable to fire a "press" event. Expected a single event object, received 3 arguments. ' +
          'To call a handler prop with custom arguments, use UNSAFE_invokeHandler().'
      : undefined,
  );
  expect(handlePress.mock.calls).toEqual(isModern() ? [] : [['param1', 'param2', 'param3']]);
});

// External fact: React Native has no default actions for `preventDefault()` to cancel, so modern
// has nothing to resolve to.
test.each([
  {
    name: 'fireEvent.press()',
    ui: (handler: jest.Mock) => <Pressable testID="subject" onPress={handler} />,
    fire: (subject: TestInstance) => fireEvent.press(subject),
    legacyResult: undefined,
  },
  {
    name: 'fireEvent() with a native event',
    ui: (handler: jest.Mock) => <TextInput testID="subject" onFocus={handler} />,
    fire: (subject: TestInstance) => fireEvent(subject, 'focus', emptyEvent),
    legacyResult: 'result',
  },
  {
    name: 'fireEvent() with a Pressability event',
    ui: (handler: jest.Mock) => <Pressable testID="subject" onLongPress={handler} />,
    fire: (subject: TestInstance) => fireEvent(subject, 'longPress', emptyEvent),
    legacyResult: 'result',
  },
  {
    name: 'fireEvent.changeText()',
    ui: (handler: jest.Mock) => (
      <TextInput testID="subject" onChange={handler} onChangeText={handler} />
    ),
    fire: (subject: TestInstance) => fireEvent.changeText(subject, 'Hello'),
    legacyResult: 'result',
  },
])(
  '$name resolves to undefined when the handler calls preventDefault() and returns a value (legacy: to the handler result)',
  async ({ ui, fire, legacyResult }) => {
    const handler = jest.fn((event: unknown) => {
      (event as Partial<SyntheticEvent> | undefined)?.preventDefault?.();
      return 'result';
    });
    await render(ui(handler));

    await expect(fire(screen.getByTestId('subject'))).resolves.toBe(
      isModern() ? undefined : legacyResult,
    );
    expect(handler).toHaveBeenCalled();
  },
);

test.each([
  {
    name: 'fireEvent.press()',
    ui: (handler: jest.Mock) => <Pressable testID="subject" onPress={handler} />,
    fire: (subject: TestInstance) => fireEvent.press(subject),
  },
  {
    name: 'fireEvent()',
    ui: (handler: jest.Mock) => <TextInput testID="subject" onFocus={handler} />,
    fire: (subject: TestInstance) => fireEvent(subject, 'focus', emptyEvent),
  },
])('$name resolves to undefined when the handler returns nothing', async ({ ui, fire }) => {
  const handler = jest.fn();
  await render(ui(handler));

  await expect(fire(screen.getByTestId('subject'))).resolves.toBeUndefined();
  expect(handler).toHaveBeenCalledTimes(1);
});

test('fireEvent bubbles event to parent handler', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <Text>Press me</Text>
    </Pressable>,
  );
  await fireEvent.press(screen.getByText('Press me'));
  expect(onPress).toHaveBeenCalled();
});

test('fireEvent dispatches bubbling events through capture and bubble phases (legacy: calls only the nearest handler)', async () => {
  const calls: string[] = [];
  const onPointerDown = jest.fn(() => calls.push('target.onPointerDown'));
  await render(
    <View
      onPointerDownCapture={() => calls.push('parent.onPointerDownCapture')}
      onPointerDown={() => calls.push('parent.onPointerDown')}
    >
      <View testID="target" onPointerDown={onPointerDown} />
    </View>,
  );

  await fireEvent(screen.getByTestId('target'), 'pointerDown', { nativeEvent: { pointerId: 1 } });

  // External fact: React Native dispatches a `SyntheticEvent` through capture and bubble phases.
  expect(calls).toEqual(
    isModern()
      ? ['parent.onPointerDownCapture', 'target.onPointerDown', 'parent.onPointerDown']
      : ['target.onPointerDown'],
  );
  const event = (onPointerDown.mock.calls[0] as unknown[])[0] as SyntheticEvent;
  expect(event instanceof SyntheticEvent).toBe(isModern());
  expect(event.nativeEvent).toEqual({ pointerId: 1 });
});

test('fireEvent does not call props of composite components (legacy: calls them)', async () => {
  const onCompositeFocus = jest.fn();
  function Wrapper({ children }: { children: React.ReactNode; onFocus: () => void }) {
    return <View>{children}</View>;
  }

  await render(
    <Wrapper onFocus={onCompositeFocus}>
      <TextInput testID="input" />
    </Wrapper>,
  );

  await fireEvent(screen.getByTestId('input'), 'focus', emptyEvent);

  // External fact: React Native dispatches events only to host elements.
  expect(onCompositeFocus).toHaveBeenCalledTimes(isModern() ? 0 : 1);
});

describe('event object', () => {
  test.each([
    ['without an event object', []],
    ['with an undefined event object', [undefined]],
  ])('fires %s (legacy: calls the handler without arguments)', async (_, args) => {
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onFocus={onFocus} />);

    await fireEvent(screen.getByTestId('input'), 'focus', ...args);

    // External fact: in React Native, handlers always receive an event.
    expect(onFocus.mock.calls).toEqual(isModern() ? [[anySyntheticEvent]] : [args]);
    expect(onFocus.mock.calls[0][0]?.nativeEvent).toEqual(isModern() ? {} : undefined);
  });

  test('fires Pressability events without an event object (legacy: calls the callback without arguments)', async () => {
    const onPressIn = jest.fn();
    await render(<Pressable testID="pressable" onPressIn={onPressIn} />);

    await fireEvent(screen.getByTestId('pressable'), 'pressIn');

    expect(onPressIn.mock.calls).toEqual(isModern() ? [[anySyntheticEvent]] : [[]]);
  });

  test('throws without an event object for unknown event types (legacy: calls the handler without arguments)', async () => {
    const onPageSelected = jest.fn();
    await render(<View testID="pager" {...{ onPageSelected }} />);

    const error = await getErrorMessage(fireEvent(screen.getByTestId('pager'), 'pageSelected'));

    expect(error).toBe(
      isModern()
        ? `Unable to fire a "pageSelected" event. React Native doesn't know "pageSelected". ` +
            'For a native event of a third-party component, pass dispatch: "direct" or "bubbling" ' +
            'in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. ' +
            'To call a handler prop directly, use UNSAFE_invokeHandler().'
        : undefined,
    );
    expect(onPageSelected.mock.calls).toEqual(isModern() ? [] : [[]]);
  });

  test.each([
    ['text', 'string "text"'],
    [42, 'number 42'],
    [null, 'null'],
    [[{ nativeEvent: {} }], 'an array'],
    [new Date(0), 'an instance of Date'],
    [() => {}, 'a function'],
  ])(
    'throws when the event is %p (legacy: passes it to the handler)',
    async (event, description) => {
      const onFocus = jest.fn();
      await render(<TextInput testID="input" onFocus={onFocus} />);

      const error = await getErrorMessage(fireEvent(screen.getByTestId('input'), 'focus', event));

      expect(error).toBe(
        isModern()
          ? `Unable to fire a "focus" event. Expected an event object, received ${description}.`
          : undefined,
      );
      expect(onFocus.mock.calls).toEqual(isModern() ? [] : [[event]]);
    },
  );

  test.each([
    [{ target: 1 }, '"target". "target" is provided by the event.'],
    [
      { target: {}, currentTarget: { measure: () => {} } },
      '"target", "currentTarget". "target", "currentTarget" are provided by the event.',
    ],
    [{ persist: () => {} }, '"persist". "persist" is provided by the event.'],
    [
      { preventDefault: () => {}, dispatchConfig: {} },
      '"preventDefault", "dispatchConfig". "preventDefault", "dispatchConfig" are provided by the event.',
    ],
    [{ text: 'Hello' }, '"text". Pass "text" in "nativeEvent" instead.'],
    [
      { text: 'Hello', target: 1, persist: () => {} },
      '"text", "target", "persist". "target", "persist" are provided by the event. Pass "text" in "nativeEvent" instead.',
    ],
  ])(
    'throws on unsupported keys %p (legacy: passes them to the handler)',
    async (keys, message) => {
      const onFocus = jest.fn();
      await render(<TextInput testID="input" onFocus={onFocus} />);

      const event = { nativeEvent: {}, ...keys };
      const error = await getErrorMessage(fireEvent(screen.getByTestId('input'), 'focus', event));

      expect(error).toBe(
        isModern()
          ? `Unable to fire a "focus" event. Unsupported event object keys: ${message}`
          : undefined,
      );
      expect(onFocus.mock.calls).toEqual(isModern() ? [] : [[event]]);
    },
  );

  test('throws when nativeEvent is not an object (legacy: passes it to the handler)', async () => {
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onFocus={onFocus} />);

    const error = await getErrorMessage(
      fireEvent(screen.getByTestId('input'), 'focus', { nativeEvent: 'text' }),
    );

    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "focus" event. Expected "nativeEvent" to be an object, received string "text".'
        : undefined,
    );
    expect(onFocus).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test.each([
    ['123', 'string "123"'],
    [Number.NaN, 'number NaN'],
    [Infinity, 'number Infinity'],
    [null, 'null'],
  ])(
    'throws when timeStamp is %p (legacy: passes it to the handler)',
    async (timeStamp, description) => {
      const onFocus = jest.fn();
      await render(<TextInput testID="input" onFocus={onFocus} />);

      const error = await getErrorMessage(
        fireEvent(screen.getByTestId('input'), 'focus', { timeStamp }),
      );

      expect(error).toBe(
        isModern()
          ? `Unable to fire a "focus" event. Expected "timeStamp" to be a finite number, received ${description}.`
          : undefined,
      );
      expect(onFocus).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test('passes timeStamp to handlers as event.timeStamp', async () => {
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onFocus={onFocus} />);

    const nativeEvent = { timestamp: 100 };
    await fireEvent(screen.getByTestId('input'), 'focus', { nativeEvent, timeStamp: 42 });

    const event = onFocus.mock.calls[0][0];
    expect(event.timeStamp).toBe(42);
    expect(event.nativeEvent).toBe(nativeEvent);
    expect(nativeEvent).toEqual({ timestamp: 100 });
  });

  test('passes nativeEvent to handlers in an event targeting the element (legacy: passes the event object as given)', async () => {
    const onSubmitEditing = jest.fn();
    await render(<TextInput testID="input" onSubmitEditing={onSubmitEditing} />);

    const nativeEvent = { text: 'Hello', target: 1 };
    await fireEvent(screen.getByTestId('input'), 'submitEditing', { nativeEvent });

    expect(onSubmitEditing).toHaveBeenCalledTimes(1);
    const event = onSubmitEditing.mock.calls[0][0];
    expect(event.nativeEvent).toBe(nativeEvent);
    // External fact: React Native passes a `SyntheticEvent`.
    expect(event.type).toBe(isModern() ? 'submitediting' : undefined);
    expect(event.target).toBe(isModern() ? screen.getByTestId('input') : undefined);
  });

  test('uses an empty nativeEvent when the event object has none (legacy: passes the event object as given)', async () => {
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onFocus={onFocus} />);

    await fireEvent(screen.getByTestId('input'), 'focus', {});

    expect(onFocus.mock.calls[0][0].nativeEvent).toEqual(isModern() ? {} : undefined);
  });

  test('accepts an event object without a prototype', async () => {
    const onFocus = jest.fn();
    await render(<TextInput testID="input" onFocus={onFocus} />);

    await fireEvent(screen.getByTestId('input'), 'focus', Object.create(null));

    expect(onFocus).toHaveBeenCalledTimes(1);
  });
});

describe('fireEvent.press', () => {
  test('passes a SyntheticEvent with default touch payload to handler (legacy: a plain event object)', async () => {
    const onPress = jest.fn();
    await render(<Pressable testID="btn" onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('btn'));
    // External fact: React Native fills the touch arrays.
    expect(onPress.mock.calls[0][0].nativeEvent).toEqual(
      isModern() ? getTouchPayload(false) : { ...defaultTouchPayload, timestamp: 100100100100 },
    );
    // External fact: React Native passes a `SyntheticEvent`.
    expect(onPress.mock.calls[0][0] instanceof SyntheticEvent).toBe(isModern());
    if (isModern()) return;
    expect({ ...onPress.mock.calls[0][0], nativeEvent: undefined }).toMatchInlineSnapshot(`
      {
        "currentTarget": {
          "measure": [Function],
        },
        "isDefaultPrevented": [Function],
        "isPersistent": [Function],
        "isPropagationStopped": [Function],
        "nativeEvent": undefined,
        "persist": [Function],
        "preventDefault": [Function],
        "stopPropagation": [Function],
        "target": {},
        "timeStamp": 0,
      }
    `);
  });

  function getSyntheticEvent(event: unknown): SyntheticEvent {
    return event as SyntheticEvent;
  }

  test('passes a press event from the pressed element to the responder (legacy: a plain event object)', async () => {
    let event: SyntheticEvent | undefined;
    let currentTarget: unknown;
    let eventPhase: number | undefined;
    await render(
      <Pressable
        testID="pressable"
        onPress={(e) => {
          event = getSyntheticEvent(e);
          currentTarget = event.currentTarget;
          eventPhase = event.eventPhase;
        }}
      >
        <Text>Press me</Text>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Press me'));

    expect(event?.nativeEvent).toEqual(isModern() ? getTouchPayload(false) : defaultTouchPayload);
    // External fact: in React Native, the event targets the pressed element, and Pressability calls
    // `onPress` of the responder.
    if (!isModern()) return;
    expect(event?.type).toBe('responderRelease');
    expect(event?.dispatchConfig).toEqual({
      registrationName: 'onResponderRelease',
      dependencies: ['topTouchCancel', 'topTouchEnd'],
    });
    expect(event?.target).toBe(screen.getByText('Press me'));
    expect(currentTarget).toBe(screen.getByTestId('pressable'));
    // External fact: the responder system calls the handler directly, without an event dispatch.
    expect(eventPhase).toBe(event?.NONE);
    expect(event?.isTrusted).toBe(false);
    expect(event?.currentTarget).toBeNull();
  });

  test('overrides default event properties with passed event props', async () => {
    const onPress = jest.fn();
    await render(<Pressable testID="btn" onPress={onPress} />);
    const customEventData = { nativeEvent: { pageX: 20, pageY: 30 }, timeStamp: 123 };
    await fireEvent.press(screen.getByTestId('btn'), customEventData);
    expect(onPress.mock.calls[0][0].nativeEvent).toEqual(
      isModern()
        ? getTouchPayload(false, { pageX: 20, pageY: 30 })
        : { ...defaultTouchPayload, pageX: 20, pageY: 30, timestamp: 100100100100 },
    );
    expect(onPress.mock.calls[0][0].timeStamp).toBe(123);
    if (isModern()) return;
    expect(onPress.mock.calls[0][0]).toMatchInlineSnapshot(`
      {
        "currentTarget": {
          "measure": [Function],
        },
        "isDefaultPrevented": [Function],
        "isPersistent": [Function],
        "isPropagationStopped": [Function],
        "nativeEvent": {
          "changedTouches": [],
          "identifier": 0,
          "locationX": 0,
          "locationY": 0,
          "pageX": 20,
          "pageY": 30,
          "target": 0,
          "timestamp": 100100100100,
          "touches": [],
        },
        "persist": [Function],
        "preventDefault": [Function],
        "stopPropagation": [Function],
        "target": {},
        "timeStamp": 123,
      }
    `);
  });

  test('throws on unsupported event object keys (legacy: merges them into the event)', async () => {
    const onPress = jest.fn();
    await render(<Pressable testID="pressable" onPress={onPress} />);
    const pressable = screen.getByTestId('pressable');

    const error = await getErrorMessage(fireEvent.press(pressable, { persist: jest.fn() }));
    // External fact: in React Native, the event provides its own methods.
    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "press" event. Unsupported event object keys: "persist". "persist" is provided by the event.'
        : undefined,
    );
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);

    await fireEvent.press(pressable, undefined);
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 1 : 2);
  });

  test.each([
    ['Pressable', Pressable],
    ['TouchableOpacity', TouchableOpacity],
    ['TouchableHighlight', TouchableHighlight],
    ['TouchableWithoutFeedback', TouchableWithoutFeedback],
    ['TouchableNativeFeedback', TouchableNativeFeedback],
  ])('works on %s', async (_, Component) => {
    const onPress = jest.fn();
    await render(
      // oxlint-disable-next-line typescript/ban-ts-comment -- the error occurs only with some React Native versions
      // @ts-ignore - Component is a valid React component - but some RN versions have incorrect type definitions
      <Component testID="subject" onPress={onPress}>
        <Text>Press me</Text>
      </Component>,
    );
    await fireEvent.press(screen.getByTestId('subject'));
    expect(onPress).toHaveBeenCalled();
  });

  test('calls only onPress, not onPressIn, onPressOut or onLongPress', async () => {
    const calls: string[] = [];
    await render(
      <Pressable
        testID="pressable"
        onPress={() => calls.push('onPress')}
        onPressIn={() => calls.push('onPressIn')}
        onPressOut={() => calls.push('onPressOut')}
        onLongPress={() => calls.push('onLongPress')}
      />,
    );

    await fireEvent.press(screen.getByTestId('pressable'));

    expect(calls).toEqual(['onPress']);
  });

  test('calls onPress of host elements that have it, the innermost only', async () => {
    const onInnerPress = jest.fn();
    const onOuterPress = jest.fn();
    await render(
      <Text onPress={onOuterPress}>
        Outer <Text onPress={onInnerPress}>Inner</Text>
      </Text>,
    );

    await fireEvent.press(screen.getByText('Inner'));

    expect(onInnerPress).toHaveBeenCalledTimes(1);
    expect(onOuterPress).not.toHaveBeenCalled();
    if (!isModern()) return;
    expect(onInnerPress.mock.calls[0][0].currentTarget).toBeNull();
  });

  test('calls onPress of editable TextInput', async () => {
    const onPress = jest.fn();
    await render(<TextInput testID="input" onPress={onPress} />);

    await fireEvent.press(screen.getByTestId('input'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('calls onPress of TextInput, not of the Pressable around it', async () => {
    const onInputPress = jest.fn();
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <TextInput testID="input" onPress={onInputPress} />
      </Pressable>,
    );

    await fireEvent.press(screen.getByTestId('input'));

    expect(onInputPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  test.each([
    ['without onPress* props', {}],
    ['with only onPressIn', { onPressIn: () => {} }],
  ])(
    'does not call onPress of the Pressable around TextInput %s (legacy: calls it)',
    async (_, inputProps) => {
      const onPress = jest.fn();
      await render(
        <Pressable onPress={onPress}>
          <TextInput testID="input" {...inputProps} />
        </Pressable>,
      );

      await fireEvent.press(screen.getByTestId('input'));

      // External fact: in React Native, TextInput's Pressability always claims the touch, so it
      // never reaches the Pressable. The Jest mock of TextInput has no responder props, so legacy
      // goes on to the nearest ancestor with `onPress`.
      expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test('works with testOnly_onPress handlers', async () => {
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const onLongPress = jest.fn();
    const testOnlyPressProps = {
      testOnly_onPress: onPress,
      testOnly_onPressIn: onPressIn,
      testOnly_onPressOut: onPressOut,
      testOnly_onLongPress: onLongPress,
    };

    await render(<View testID="subject" {...testOnlyPressProps} />);

    const subject = screen.getByTestId('subject');

    await fireEvent.press(subject);
    expect(onPress).toHaveBeenCalledTimes(1);

    await fireEvent(subject, 'pressIn', emptyEvent);
    expect(onPressIn).toHaveBeenCalledTimes(1);

    await fireEvent(subject, 'pressOut', emptyEvent);
    expect(onPressOut).toHaveBeenCalledTimes(1);

    await fireEvent(subject, 'longPress', emptyEvent);
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  test('renders state updates from onPress', async () => {
    const Counter = () => {
      const [count, setCount] = React.useState(0);
      return (
        <Pressable onPress={() => setCount(count + 1)}>
          <Text>Count: {count}</Text>
        </Pressable>
      );
    };
    await render(<Counter />);

    await fireEvent.press(screen.getByText('Count: 0'));

    expect(screen.getByText('Count: 1')).toBeOnTheScreen();
  });

  test('rethrows onPress error after rendering state updates (legacy: without rendering them)', async () => {
    const Counter = () => {
      const [count, setCount] = React.useState(0);
      return (
        <Pressable
          onPress={() => {
            setCount(count + 1);
            throw new Error('Press error');
          }}
        >
          <Text>Count: {count}</Text>
        </Pressable>
      );
    };
    await render(<Counter />);

    await expect(fireEvent.press(screen.getByText('Count: 0'))).rejects.toThrow('Press error');
    expect(screen.getByText(isModern() ? 'Count: 1' : 'Count: 0')).toBeOnTheScreen();
  });
});

describe('fireEvent.changeText', () => {
  function logChangeHandlers(calls: string[], id: string) {
    return {
      onChange: () => calls.push(`${id}.onChange`),
      onChangeCapture: () => calls.push(`${id}.onChangeCapture`),
    };
  }

  test('fires change event with the text, then calls onChangeText (legacy: calls only onChangeText)', async () => {
    const calls: string[] = [];
    const onChange = jest.fn((_event: unknown) => calls.push('onChange'));
    const onChangeText = jest.fn((_text: string) => calls.push('onChangeText'));
    await render(<TextInput testID="input" onChange={onChange} onChangeText={onChangeText} />);
    const input = screen.getByTestId('input');

    await fireEvent.changeText(input, 'Hello');

    // External fact: in React Native, TextInput calls `onChangeText` from its `onChange`.
    expect(calls).toEqual(isModern() ? ['onChange', 'onChangeText'] : ['onChangeText']);
    expect(onChangeText).toHaveBeenCalledWith('Hello');
    expect(nativeState.valueForInstance.get(input)).toBe('Hello');
    if (!isModern()) return;
    const event = onChange.mock.calls[0][0] as SyntheticEvent;
    expect(event.type).toBe('change');
    expect(event.target).toBe(input);
    expect(event.nativeEvent).toEqual({
      text: 'Hello',
      target: 0,
      eventCount: 0,
      selection: { start: 5, end: 5 },
    });
  });

  test('calls onChangeText after the input onChange, before ancestors onChange (legacy: calls only onChangeText)', async () => {
    const calls: string[] = [];
    await render(
      <View {...logChangeHandlers(calls, 'parent')}>
        <TextInput
          testID="input"
          {...logChangeHandlers(calls, 'input')}
          onChangeText={() => calls.push('input.onChangeText')}
        />
      </View>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    // External fact: in React Native, `change` goes through capture and bubble phases, and
    // TextInput calls `onChangeText` from its `onChange`.
    expect(calls).toEqual(
      isModern()
        ? [
            'parent.onChangeCapture',
            'input.onChangeCapture',
            'input.onChange',
            'input.onChangeText',
            'parent.onChange',
          ]
        : ['input.onChangeText'],
    );
  });

  test('does not call onChangeText of an ancestor (legacy: calls it)', async () => {
    const onChangeText = jest.fn();
    await render(
      <View {...{ onChangeText }}>
        <TextInput testID="input" />
      </View>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    // External fact: in React Native, only TextInput calls its own `onChangeText`.
    expect(onChangeText).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('does not call onChange or onChangeText when a capture handler stops propagation (legacy: calls onChangeText)', async () => {
    const onChange = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <View {...{ onChangeCapture: (event: SyntheticEvent) => event.stopPropagation() }}>
        <TextInput testID="input" onChange={onChange} onChangeText={onChangeText} />
      </View>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    // External fact: React Native calls the capture handler first, and it can stop the event.
    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeText).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('calls onChangeText when the input onChange stops propagation', async () => {
    const onParentChange = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <View {...{ onChange: onParentChange }}>
        <TextInput
          testID="input"
          onChange={(event) => event.stopPropagation()}
          onChangeText={onChangeText}
        />
      </View>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(onChangeText).toHaveBeenCalledWith('Hello');
    expect(onParentChange).not.toHaveBeenCalled();
  });

  test('does not call onChangeText when the input onChange throws (legacy: does not call onChange)', async () => {
    const onChangeText = jest.fn();
    await render(
      <TextInput
        testID="input"
        onChange={() => {
          throw new Error('Change error');
        }}
        onChangeText={onChangeText}
      />,
    );

    const error = await getErrorMessage(fireEvent.changeText(screen.getByTestId('input'), 'Hello'));

    expect(error).toBe(isModern() ? 'Change error' : undefined);
    expect(onChangeText).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('saves value of uncontrolled TextInput before handlers run', async () => {
    let value;
    const onChangeText = jest.fn(() => {
      value = nativeState.valueForInstance.get(screen.getByTestId('input'));
    });
    await render(<TextInput testID="input" onChangeText={onChangeText} />);

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(value).toBe('Hello');
    expect(screen.getByTestId('input')).toHaveDisplayValue('Hello');
  });

  test('renders state updates from handlers', async () => {
    function Subject() {
      const [value, setValue] = React.useState('');
      return <TextInput testID="input" value={value} onChangeText={setValue} />;
    }

    await render(<Subject />);
    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(screen.getByTestId('input')).toHaveDisplayValue('Hello');
  });

  test('does not fire on non-editable TextInput', async () => {
    const onChange = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <TextInput testID="input" editable={false} onChange={onChange} onChangeText={onChangeText} />,
    );
    const input = screen.getByTestId('input');

    await fireEvent.changeText(input, 'Hello');

    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeText).not.toHaveBeenCalled();
    expect(nativeState.valueForInstance.get(input)).toBeUndefined();
  });

  test('does not fire on read-only TextInput', async () => {
    const onChange = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <TextInput testID="input" readOnly onChange={onChange} onChangeText={onChangeText} />,
    );
    const input = screen.getByTestId('input');

    await fireEvent.changeText(input, 'Hello');

    expect(onChange).not.toHaveBeenCalled();
    expect(onChangeText).not.toHaveBeenCalled();
    expect(nativeState.valueForInstance.get(input)).toBeUndefined();
  });

  test('throws on elements other than TextInput (legacy: calls onChangeText of any element)', async () => {
    const onChangeText = jest.fn();
    await render(<View testID="view" {...{ onChangeText }} />);

    const error = await getErrorMessage(fireEvent.changeText(screen.getByTestId('view'), 'Hello'));

    // External fact: in React Native, only TextInput calls `onChangeText`.
    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "changeText" event. Expected a host "TextInput" element, received "View".'
        : undefined,
    );
    expect(onChangeText).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('throws when text is not a string (legacy: passes it to onChangeText)', async () => {
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);

    const error = await getErrorMessage(
      // @ts-expect-error: checks a value that the types do not permit
      fireEvent.changeText(screen.getByTestId('input'), 5),
    );

    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "changeText" event. Expected text to be a string, received number 5.'
        : undefined,
    );
    expect(onChangeText.mock.calls).toEqual(isModern() ? [] : [[5]]);
  });

  test('throws when fired as `onChangeText` (legacy: calls it and updates native state)', async () => {
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);
    const input = screen.getByTestId('input');
    const error = await getErrorMessage(fireEvent(input, 'onChangeText', 'new text'));
    // External fact: `changeText` is not a native event. `TextInput` calls `onChangeText` from its
    // `onChange`.
    expect(error).toBe(
      isModern()
        ? `Unable to fire a "changeText" event. React Native doesn't dispatch "changeText" natively. Use fireEvent.changeText() or userEvent.type() instead.`
        : undefined,
    );
    expect(onChangeText.mock.calls).toEqual(isModern() ? [] : [['new text']]);
    expect(nativeState.valueForInstance.get(input)).toBe(isModern() ? undefined : 'new text');
  });

  test('throws when fired as `changeText` with an event object (legacy: calls onChangeText)', async () => {
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);

    const error = await getErrorMessage(
      fireEvent(screen.getByTestId('input'), 'changeText', emptyEvent),
    );

    expect(error).toBe(
      isModern()
        ? `Unable to fire a "changeText" event. React Native doesn't dispatch "changeText" natively. Use fireEvent.changeText() or userEvent.type() instead.`
        : undefined,
    );
    expect(onChangeText.mock.calls).toEqual(isModern() ? [] : [[emptyEvent]]);
  });
});

describe('fireEvent `change` on TextInput', () => {
  const textEvent = { nativeEvent: { text: 'Hello' } };

  test('calls onChangeText after onChange, before ancestors onChange (legacy: calls only onChange)', async () => {
    const calls: string[] = [];
    await render(
      <View {...{ onChange: () => calls.push('parent.onChange') }}>
        <TextInput
          testID="input"
          onChange={() => calls.push('input.onChange')}
          onChangeText={(text) => calls.push(`input.onChangeText ${text}`)}
        />
      </View>,
    );

    await fireEvent(screen.getByTestId('input'), 'change', textEvent);

    // External fact: in React Native, TextInput calls `onChangeText` from its `onChange`.
    expect(calls).toEqual(
      isModern()
        ? ['input.onChange', 'input.onChangeText Hello', 'parent.onChange']
        : ['input.onChange'],
    );
  });

  test('calls onChangeText of a TextInput without onChange and does not warn (legacy: does not call it, and warns)', async () => {
    configure({ eventDiagnostics: true });
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => {});
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);
    const input = screen.getByTestId('input');

    await fireEvent(input, 'change', textEvent);

    expect(input).toHaveDisplayValue(isModern() ? 'Hello' : '');
    expect(onChangeText.mock.calls).toEqual(isModern() ? [['Hello']] : []);
    expect(warn).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    warn.mockRestore();
  });

  test('calls onChangeText when fired on Text inside the TextInput (legacy: does not call it)', async () => {
    const onChangeText = jest.fn();
    await render(
      <TextInput onChangeText={onChangeText}>
        <Text>Nested</Text>
      </TextInput>,
    );

    await fireEvent(screen.getByText('Nested'), 'change', textEvent);

    expect(onChangeText.mock.calls).toEqual(isModern() ? [['Hello']] : []);
  });

  test('does not call onChangeText without a text in the event', async () => {
    const onChangeText = jest.fn();
    await render(<TextInput testID="input" onChangeText={onChangeText} />);

    await fireEvent(screen.getByTestId('input'), 'change', emptyEvent);

    expect(onChangeText).not.toHaveBeenCalled();
  });

  test('does not call onChangeText of an element other than TextInput', async () => {
    const onChangeText = jest.fn();
    await render(<View testID="view" {...{ onChangeText }} />);

    await fireEvent(screen.getByTestId('view'), 'change', textEvent);

    expect(onChangeText).not.toHaveBeenCalled();
  });
});

describe('native state', () => {
  test('change event saves value of TextInput in native state (legacy: does not save it)', async () => {
    await render(<TextInput testID="input" />);
    const input = screen.getByTestId('input');

    await fireEvent(input, 'change', { nativeEvent: { text: 'new text' } });

    expect(nativeState.valueForInstance.get(input)).toBe(isModern() ? 'new text' : undefined);
  });

  test('change event without text or on non-editable TextInput does not save value', async () => {
    await render(
      <>
        <TextInput testID="input" />
        <TextInput testID="non-editable" editable={false} />
      </>,
    );
    const input = screen.getByTestId('input');
    const nonEditable = screen.getByTestId('non-editable');

    await fireEvent(input, 'change', emptyEvent);
    await fireEvent(nonEditable, 'change', { nativeEvent: { text: 'Hello' } });

    expect(nativeState.valueForInstance.get(input)).toBeUndefined();
    expect(nativeState.valueForInstance.get(nonEditable)).toBeUndefined();
  });

  test('is saved before handlers run', async () => {
    let contentOffset;
    const onScroll = jest.fn(() => {
      contentOffset = nativeState.contentOffsetForInstance.get(screen.getByTestId('scroll'));
    });
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);

    await fireEvent(screen.getByTestId('scroll'), 'scroll', verticalScrollEvent);

    expect(contentOffset).toEqual({ x: 0, y: 200 });
  });
});

describe('fireEvent.scroll', () => {
  test('passes a SyntheticEvent with default scroll payload to handler (legacy: a plain event object)', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView);
    expect(onScroll.mock.calls[0][0].nativeEvent).toMatchInlineSnapshot(`
      {
        "contentInset": {
          "bottom": 0,
          "left": 0,
          "right": 0,
          "top": 0,
        },
        "contentOffset": {
          "x": 0,
          "y": 0,
        },
        "contentSize": {
          "height": 0,
          "width": 0,
        },
        "layoutMeasurement": {
          "height": 0,
          "width": 0,
        },
        "responderIgnoreScroll": true,
        "target": 0,
        "velocity": {
          "x": 0,
          "y": 0,
        },
      }
    `);
    // External fact: React Native passes a direct `SyntheticEvent`.
    expect(onScroll.mock.calls[0][0] instanceof SyntheticEvent).toBe(isModern());
    expect(onScroll.mock.calls[0][0].type).toBe(isModern() ? 'scroll' : undefined);
    expect(onScroll.mock.calls[0][0].rnIsDirect).toBe(isModern() ? true : undefined);
    if (isModern()) return;
    expect({ ...onScroll.mock.calls[0][0], nativeEvent: undefined }).toMatchInlineSnapshot(`
      {
        "currentTarget": {},
        "isDefaultPrevented": [Function],
        "isPersistent": [Function],
        "isPropagationStopped": [Function],
        "nativeEvent": undefined,
        "persist": [Function],
        "preventDefault": [Function],
        "stopPropagation": [Function],
        "target": {},
        "timeStamp": 0,
      }
    `);
  });

  test('overrides default event properties with passed event props', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    const customEventData = {
      nativeEvent: { contentOffset: { x: 50, y: 200 }, zoomScale: 2 },
      timeStamp: 123,
    };
    await fireEvent.scroll(scrollView, customEventData);
    expect(onScroll.mock.calls[0][0].nativeEvent).toMatchInlineSnapshot(`
      {
        "contentInset": {
          "bottom": 0,
          "left": 0,
          "right": 0,
          "top": 0,
        },
        "contentOffset": {
          "x": 50,
          "y": 200,
        },
        "contentSize": {
          "height": 0,
          "width": 0,
        },
        "layoutMeasurement": {
          "height": 0,
          "width": 0,
        },
        "responderIgnoreScroll": true,
        "target": 0,
        "velocity": {
          "x": 0,
          "y": 0,
        },
        "zoomScale": 2,
      }
    `);
    expect(onScroll.mock.calls[0][0].timeStamp).toBe(123);
  });

  test('throws on unsupported event object keys (legacy: merges them into the event)', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);

    const error = await getErrorMessage(
      fireEvent.scroll(screen.getByTestId('scroll'), { persist: () => {} }),
    );

    // External fact: in React Native, the event provides its own methods.
    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "scroll" event. Unsupported event object keys: "persist". "persist" is provided by the event.'
        : undefined,
    );
    expect(onScroll).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('works on ScrollView', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView, verticalScrollEvent);
    expect(onScroll.mock.calls[0][0]).toMatchObject(verticalScrollEvent);
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 0,
      y: 200,
    });
  });

  test.each([
    ['onScroll', 'scroll'],
    ['onScrollBeginDrag', 'scrollBeginDrag'],
    ['onScrollEndDrag', 'scrollEndDrag'],
    ['onMomentumScrollBegin', 'momentumScrollBegin'],
    ['onMomentumScrollEnd', 'momentumScrollEnd'],
  ])('fires %s on ScrollView', async (propName, eventType) => {
    const handler = jest.fn();
    await render(<ScrollView testID="scroll" {...{ [propName]: handler }} />);
    const scrollView = screen.getByTestId('scroll');
    await fireEvent(scrollView, eventType, verticalScrollEvent);
    // External fact: React Native passes a `SyntheticEvent`.
    expect(handler.mock.calls).toEqual([[isModern() ? anySyntheticEvent : verticalScrollEvent]]);
    expect(handler.mock.calls[0][0]).toMatchObject(verticalScrollEvent);
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 0,
      y: 200,
    });
  });

  test('without contentOffset scrolls to (0, 0)', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView, {});
    expect(onScroll.mock.calls[0][0]).toMatchObject({
      nativeEvent: { contentOffset: { x: 0, y: 0 } },
    });
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 0,
      y: 0,
    });
  });

  test('uses default payload when the event object is undefined', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent.scroll(scrollView, undefined);
    await fireEvent.scroll(scrollView);

    expect(onScroll).toHaveBeenCalledTimes(2);
    expect(onScroll.mock.calls[0][0].nativeEvent).toEqual(onScroll.mock.calls[1][0].nativeEvent);
  });

  test('with non-finite contentOffset values uses 0', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView, {
      nativeEvent: { contentOffset: { y: Infinity } },
    });
    expect(onScroll).toHaveBeenCalled();
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 0,
      y: 0,
    });
  });

  test('with horizontal scroll updates native state', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView, horizontalScrollEvent);
    expect(onScroll.mock.calls[0][0]).toMatchObject(horizontalScrollEvent);
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 50,
      y: 0,
    });
  });

  test('without contentOffset via fireEvent() scrolls to (0, 0) (legacy: does not update native state)', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent(scrollView, 'scroll', { nativeEvent: {} });
    expect(onScroll).toHaveBeenCalled();
    // External fact: a device always sends `contentOffset`.
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual(
      isModern() ? { x: 0, y: 0 } : undefined,
    );
  });

  test.each([
    'scroll',
    'scrollBeginDrag',
    'scrollEndDrag',
    'momentumScrollBegin',
    'momentumScrollEnd',
  ])(
    'fireEvent() with %s passes the payload of fireEvent.scroll() (legacy: the event object as given)',
    async (eventType) => {
      const handler = jest.fn();
      await render(
        <ScrollView
          testID="scroll"
          onLayout={() => {}}
          {...{ [getEventHandlerName(eventType)]: handler }}
        />,
      );
      const scrollView = screen.getByTestId('scroll');
      const event = { nativeEvent: { contentOffset: { x: 0, y: 200 } } };

      await fireEvent.layout(scrollView, { width: 390, height: 750 });
      await fireEvent(scrollView, eventType, event);

      // External fact: a device sends the full scroll payload for every scroll event.
      expect(handler.mock.calls[0][0].nativeEvent).toEqual(
        isModern()
          ? {
              ...buildScrollNativeEvent({ x: 0, y: 200 }),
              layoutMeasurement: { width: 390, height: 750 },
            }
          : event.nativeEvent,
      );
    },
  );

  test.each([
    'scroll',
    'scrollBeginDrag',
    'scrollEndDrag',
    'momentumScrollBegin',
    'momentumScrollEnd',
  ])(
    'fireEvent() with %s without contentOffset keeps the current scroll position (legacy: the event object as given)',
    async (eventType) => {
      const handler = jest.fn();
      await render(
        <ScrollView testID="scroll" {...{ [getEventHandlerName(eventType)]: handler }} />,
      );
      const scrollView = screen.getByTestId('scroll');

      await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { x: 0, y: 200 } } });
      await fireEvent(scrollView, eventType, { nativeEvent: { velocity: { x: 0, y: 1 } } });

      // External fact: a device sends the current scroll position with every scroll event.
      const lastEvent = handler.mock.calls[handler.mock.calls.length - 1][0];
      expect(lastEvent.nativeEvent.contentOffset).toEqual(
        isModern() ? { x: 0, y: 200 } : undefined,
      );
      expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({ x: 0, y: 200 });
    },
  );

  test('fireEvent.scroll() without contentOffset keeps the current scroll position (legacy: scrolls to (0, 0))', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { x: 0, y: 200 } } });
    await fireEvent.scroll(scrollView);

    const offset = isModern() ? { x: 0, y: 200 } : { x: 0, y: 0 };
    expect(onScroll.mock.calls[1][0].nativeEvent.contentOffset).toEqual(offset);
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual(offset);
  });

  test('fireEvent() with scroll event and dispatch passes nativeEvent as given', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} />);

    await fireEvent(screen.getByTestId('scroll'), 'scroll', {
      nativeEvent: { contentOffset: { x: 0, y: 200 } },
      dispatch: 'direct',
    });

    expect(onScroll.mock.calls[0][0].nativeEvent).toEqual({ contentOffset: { x: 0, y: 200 } });
  });

  test('fireEvent.scroll() with dispatch passes nativeEvent as given (legacy: merges it onto the default payload)', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onLayout={() => {}} onScroll={onScroll} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent.layout(scrollView, { width: 390, height: 750 });
    await fireEvent.scroll(scrollView, { nativeEvent: { contentOffset: { x: 0, y: 200 } } });
    await fireEvent.scroll(scrollView, {
      nativeEvent: { velocity: { x: 0, y: 1 } },
      dispatch: 'direct',
    });

    const { nativeEvent } = onScroll.mock.calls[1][0];
    expect(nativeEvent).toMatchObject({ velocity: { x: 0, y: 1 } });
    expect(Object.keys(nativeEvent).length === 1).toBe(isModern());
  });

  test('with non-finite x contentOffset value uses 0', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <Text>Content</Text>
      </ScrollView>,
    );
    const scrollView = screen.getByTestId('scroll');
    await fireEvent.scroll(scrollView, {
      nativeEvent: { contentOffset: { x: Infinity } },
    });
    expect(onScroll).toHaveBeenCalled();
    expect(nativeState.contentOffsetForInstance.get(scrollView)).toEqual({
      x: 0,
      y: 0,
    });
  });

  test('uses layout size from previous layout event as layoutMeasurement', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} onLayout={() => {}} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent.layout(scrollView, { width: 390, height: 750 });
    await fireEvent.scroll(scrollView);

    expect(onScroll.mock.calls[0][0].nativeEvent.layoutMeasurement).toEqual({
      width: 390,
      height: 750,
    });
  });

  test('prefers passed layoutMeasurement over layout size from layout event', async () => {
    const onScroll = jest.fn();
    await render(<ScrollView testID="scroll" onScroll={onScroll} onLayout={() => {}} />);
    const scrollView = screen.getByTestId('scroll');

    await fireEvent.layout(scrollView, { width: 390, height: 750 });
    await fireEvent.scroll(scrollView, {
      nativeEvent: { layoutMeasurement: { width: 100, height: 200 } },
    });

    expect(onScroll.mock.calls[0][0].nativeEvent.layoutMeasurement).toEqual({
      width: 100,
      height: 200,
    });
  });

  test('does not use layout size of non-ScrollView element as layoutMeasurement', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView>
        <View testID="content" onLayout={() => {}} {...{ onScroll }} />
      </ScrollView>,
    );
    const content = screen.getByTestId('content');

    await fireEvent.layout(content, { width: 390, height: 750 });
    await fireEvent.scroll(content);

    expect(onScroll.mock.calls[0][0].nativeEvent.layoutMeasurement).toEqual({
      width: 0,
      height: 0,
    });
  });
});

describe('fireEvent.layout', () => {
  test('passes a SyntheticEvent with default layout payload to handler (legacy: a plain event object)', async () => {
    const onLayout = jest.fn();
    await render(<View testID="view" onLayout={onLayout} />);

    await fireEvent.layout(screen.getByTestId('view'));

    expect(onLayout.mock.calls[0][0].nativeEvent).toMatchInlineSnapshot(`
      {
        "layout": {
          "height": 0,
          "width": 0,
          "x": 0,
          "y": 0,
        },
        "target": 0,
      }
    `);
    // External fact: React Native passes a direct `SyntheticEvent`.
    expect(onLayout.mock.calls[0][0] instanceof SyntheticEvent).toBe(isModern());
    expect(onLayout.mock.calls[0][0].type).toBe(isModern() ? 'layout' : undefined);
    expect(onLayout.mock.calls[0][0].rnIsDirect).toBe(isModern() ? true : undefined);
    if (isModern()) return;
    expect({ ...onLayout.mock.calls[0][0], nativeEvent: undefined }).toMatchInlineSnapshot(`
      {
        "currentTarget": {},
        "isDefaultPrevented": [Function],
        "isPersistent": [Function],
        "isPropagationStopped": [Function],
        "nativeEvent": undefined,
        "persist": [Function],
        "preventDefault": [Function],
        "stopPropagation": [Function],
        "target": {},
        "timeStamp": 0,
      }
    `);
  });

  test('merges the passed layout onto the zeroed rectangle', async () => {
    const onLayout = jest.fn();
    await render(<View testID="view" onLayout={onLayout} />);

    await fireEvent.layout(screen.getByTestId('view'), { width: 200, height: 80 });

    expect(onLayout.mock.calls[0][0].nativeEvent).toEqual({
      layout: { x: 0, y: 0, width: 200, height: 80 },
      target: 0,
    });
  });

  test('uses zero for layout fields passed as undefined', async () => {
    configure({ eventDiagnostics: true });
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    const onLayout = jest.fn();
    await render(
      <View>
        <View testID="with-handler" onLayout={onLayout} />
        <ScrollView testID="without-handler" />
      </View>,
    );
    const withoutHandler = screen.getByTestId('without-handler');

    await fireEvent.layout(screen.getByTestId('with-handler'), { x: undefined, width: undefined });
    await fireEvent.layout(withoutHandler, { width: undefined, height: undefined });

    expect(onLayout.mock.calls[0][0].nativeEvent.layout).toEqual({
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    });
    expect(nativeState.layoutSizeForInstance.get(withoutHandler)).toEqual({ width: 0, height: 0 });
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test('does not bubble to the handler on an ancestor element', async () => {
    const onLayout = jest.fn();
    await render(
      <View testID="parent" onLayout={onLayout}>
        <View testID="child" />
      </View>,
    );

    await fireEvent.layout(screen.getByTestId('child'), { height: 80 });

    expect(onLayout).not.toHaveBeenCalled();
  });

  test('does not bubble when fired as generic layout event (legacy: bubbles with a warning)', async () => {
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    const onLayout = jest.fn();
    await render(
      <View testID="parent" onLayout={onLayout}>
        <View testID="child" />
      </View>,
    );

    await fireEvent(screen.getByTestId('child'), 'layout', layoutEvent);

    // External fact: in React Native, layout is a direct event, so it doesn't bubble.
    expect(onLayout).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    warnSpy.mockRestore();
  });

  test('does not warn when ScrollView layout size is saved in native state without onLayout handler', async () => {
    configure({ eventDiagnostics: true });
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    await render(<ScrollView testID="scroll-view" />);

    await fireEvent.layout(screen.getByTestId('scroll-view'));

    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  test('warns when non-ScrollView element has no onLayout handler (legacy: saves its layout size)', async () => {
    configure({ eventDiagnostics: true });
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    await render(<View testID="view" />);
    const view = screen.getByTestId('view');

    await fireEvent.layout(view, { width: 100, height: 80 });

    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    expect(nativeState.layoutSizeForInstance.get(view)).toEqual(
      isModern() ? undefined : { width: 100, height: 80 },
    );
    warnSpy.mockRestore();
  });

  test('warns when element has no onLayout handler and event has no layout', async () => {
    configure({ eventDiagnostics: true });
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    await render(<View testID="view" />);

    await fireEvent(screen.getByTestId('view'), 'layout', { nativeEvent: {} });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain('No "onLayout" handler found on the element');
    warnSpy.mockRestore();
  });

  test('is not blocked by element responder rejecting touches', async () => {
    const onLayout = jest.fn();
    await render(
      <View testID="view" onLayout={onLayout} onStartShouldSetResponder={() => false} />,
    );

    await fireEvent.layout(screen.getByTestId('view'));

    expect(onLayout).toHaveBeenCalledTimes(1);
  });

  test('saves ScrollView layout size in native state', async () => {
    await render(<ScrollView testID="view" onLayout={() => {}} />);
    const view = screen.getByTestId('view');

    await fireEvent.layout(view, { x: 10, y: 20, width: 100, height: 80 });
    expect(nativeState.layoutSizeForInstance.get(view)).toEqual({ width: 100, height: 80 });

    await fireEvent(view, 'layout', { nativeEvent: { layout: { width: 50, height: Number.NaN } } });
    expect(nativeState.layoutSizeForInstance.get(view)).toEqual({ width: 50, height: 0 });
  });

  test('saves ScrollView layout size in native state even without onLayout handler', async () => {
    await render(<ScrollView testID="view" />);
    const view = screen.getByTestId('view');

    await fireEvent.layout(view, { width: 100, height: 80 });

    expect(nativeState.layoutSizeForInstance.get(view)).toEqual({ width: 100, height: 80 });
  });

  test('does not call onLayout of composite component that does not forward it', async () => {
    const onLayout = jest.fn();
    const Box = (_props: { onLayout: () => void }) => <View testID="view" />;
    await render(<Box onLayout={onLayout} />);

    await fireEvent.layout(screen.getByTestId('view'));

    expect(onLayout).not.toHaveBeenCalled();
  });
});

describe('direct events', () => {
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  type DirectEventCase = {
    name: string;
    eventType: string;
    ui: (handler: jest.Mock) => React.ReactElement;
  };

  const directEventCases: DirectEventCase[] = [
    {
      name: 'layout from View content',
      eventType: 'layout',
      ui: (handler) => (
        <View testID="emitter" onLayout={handler}>
          <View testID="target" />
        </View>
      ),
    },
    {
      name: 'accessibilityAction from Pressable content',
      eventType: 'accessibilityAction',
      ui: (handler) => (
        <Pressable
          testID="emitter"
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={handler}
        >
          <Text testID="target">Button</Text>
        </Pressable>
      ),
    },
    ...buildDirectEventCases(
      'View content',
      ['accessibilityTap', 'magicTap', 'accessibilityEscape'],
      (handlerProps) => (
        <View testID="emitter" accessible {...handlerProps}>
          <View testID="target" />
        </View>
      ),
    ),
    {
      name: 'textLayout from nested Text',
      eventType: 'textLayout',
      ui: (handler) => (
        <Text testID="emitter" onTextLayout={handler}>
          <Text testID="target">Nested</Text>
        </Text>
      ),
    },
    ...buildDirectEventCases(
      'TextInput content',
      ['scroll', 'selectionChange', 'contentSizeChange'],
      (handlerProps) => (
        <TextInput testID="emitter" {...handlerProps}>
          <Text testID="target">Nested</Text>
        </TextInput>
      ),
    ),
    ...buildDirectEventCases(
      'Image content',
      ['loadStart', 'progress', 'partialLoad', 'load', 'error', 'loadEnd'],
      (handlerProps) =>
        addUnsupportedChild(
          <Image
            testID="emitter"
            source={{ uri: 'https://example.com/image.png' }}
            {...handlerProps}
          />,
          <Text testID="target">Nested</Text>,
        ),
    ),
    ...buildDirectEventCases(
      'ScrollView content',
      [
        'scroll',
        'scrollBeginDrag',
        'scrollEndDrag',
        'momentumScrollBegin',
        'momentumScrollEnd',
        'scrollToTop',
        'contentSizeChange',
      ],
      (handlerProps) => (
        <ScrollView testID="emitter" {...handlerProps}>
          <View testID="target" />
        </ScrollView>
      ),
    ),
    {
      name: 'scroll from TextInput to ancestor ScrollView',
      eventType: 'scroll',
      ui: (handler) => (
        <ScrollView testID="emitter" onScroll={handler}>
          <TextInput testID="target" />
        </ScrollView>
      ),
    },
    {
      name: 'refresh from FlatList item',
      eventType: 'refresh',
      ui: (handler) => (
        <FlatList
          testID="emitter"
          data={['Item']}
          renderItem={({ item }) => <Text testID="target">{item}</Text>}
          refreshing={false}
          onRefresh={handler}
        />
      ),
    },
    {
      name: 'contentSizeChange from FlatList item',
      eventType: 'contentSizeChange',
      ui: (handler) => (
        <FlatList
          testID="emitter"
          data={['Item']}
          renderItem={({ item }) => <Text testID="target">{item}</Text>}
          onContentSizeChange={handler}
        />
      ),
    },
    ...buildDirectEventCases(
      'Modal content',
      ['requestClose', 'show', 'dismiss', 'orientationChange'],
      (handlerProps) => (
        <Modal testID="emitter" visible {...handlerProps}>
          <Text testID="target">Content</Text>
        </Modal>
      ),
    ),
  ];

  function addUnsupportedChild(element: React.ReactElement, child: React.ReactElement) {
    return React.cloneElement(element, {}, child);
  }

  function buildDirectEventCases(
    source: string,
    eventTypes: string[],
    ui: (handlerProps: Record<string, jest.Mock>) => React.ReactElement,
  ): DirectEventCase[] {
    return eventTypes.map((eventType) => ({
      name: `${eventType} from ${source}`,
      eventType,
      ui: (handler) => ui({ [getEventHandlerName(eventType)]: handler }),
    }));
  }

  test.each(directEventCases)(
    'does not bubble $name (legacy: bubbles with a warning)',
    async ({ eventType, ui }) => {
      const handler = jest.fn();
      await render(ui(handler));

      await fireEvent(screen.getByTestId('target'), eventType, emptyEvent);

      // External fact: in React Native, direct events don't bubble.
      expect(handler).toHaveBeenCalledTimes(isModern() ? 0 : 1);
      expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test.each(directEventCases)(
    'does not warn for $name when fired on the emitting element',
    async ({ eventType, ui }) => {
      const handler = jest.fn();
      await render(ui(handler));

      await fireEvent(screen.getByTestId('emitter'), eventType, emptyEvent);

      expect(handler).toHaveBeenCalledTimes(1);
      expect(warnSpy).not.toHaveBeenCalled();
    },
  );

  test('calls only the handler of the target when its ancestor has one too', async () => {
    const onParentLayout = jest.fn();
    const onLayout = jest.fn();
    await render(
      <View onLayout={onParentLayout}>
        <View testID="target" onLayout={onLayout} />
      </View>,
    );

    const nativeEvent = { layout: { x: 0, y: 0, width: 100, height: 50 } };
    await fireEvent(screen.getByTestId('target'), 'layout', { nativeEvent });

    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(onLayout.mock.calls[0][0].nativeEvent).toBe(nativeEvent);
    expect(onParentLayout).not.toHaveBeenCalled();
  });

  test('does not bubble scroll (legacy: warns about stopping bubbling in the next major version)', async () => {
    const onScroll = jest.fn();
    await render(
      <ScrollView testID="scroll" onScroll={onScroll}>
        <View testID="child" />
      </ScrollView>,
    );

    await fireEvent.scroll(screen.getByTestId('child'));

    // External fact: in React Native, direct events don't bubble.
    expect(onScroll).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    if (isModern()) return;
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "  ▲ fireEvent: "scroll" does not bubble in React Native. fireEvent will stop bubbling it in the next major version. Fire it on:

            <RCTScrollView
              testID="scroll"
            />
      "
    `);
  });

  test.each([true, false])(
    'does not bubble regardless of eventDiagnostics (%s) (legacy: always warns about bubbling)',
    async (eventDiagnostics) => {
      configure({ eventDiagnostics });
      await render(
        <ScrollView onScroll={() => {}}>
          <View testID="child" />
        </ScrollView>,
      );

      await fireEvent.scroll(screen.getByTestId('child'));

      // External fact: in React Native, direct events don't bubble, so with eventDiagnostics it
      // warns that the child has no handler.
      const expectedWarning = isModern()
        ? 'No "onScroll" handler found on the element.'
        : '"scroll" does not bubble in React Native';
      const isWarningExpected = !isModern() || eventDiagnostics;
      expect(warnSpy).toHaveBeenCalledTimes(isWarningExpected ? 1 : 0);
      if (!isWarningExpected) return;
      expect(warnSpy.mock.calls[0][0]).toContain(expectedWarning);
    },
  );

  test('does not call handler on composite component above the emitting element (legacy: calls it with a warning)', async () => {
    const onScroll = jest.fn();
    const Screen = (_props: { onScroll: () => void }) => (
      <ScrollView>
        <View testID="child" />
      </ScrollView>
    );
    await render(<Screen onScroll={onScroll} />);

    await fireEvent.scroll(screen.getByTestId('child'));

    // External fact: in React Native, scroll doesn't bubble, and composite props are never called.
    expect(onScroll).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('known gap: does not call handler on an element that does not emit the event (legacy: calls it without a warning)', async () => {
    const onScroll = jest.fn();
    const Screen = (_props: { onScroll: () => void }) => (
      <View>
        <ScrollView>
          <View testID="child" />
        </ScrollView>
      </View>
    );
    await render(<Screen onScroll={onScroll} />);

    await fireEvent.scroll(screen.getByTestId('child'));

    // External fact: in React Native, scroll doesn't bubble, and composite props are never called.
    expect(onScroll).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('does not call composite component handlers (legacy: calls them without a warning)', async () => {
    const onLoad = jest.fn();
    const onShow = jest.fn();
    const Card = (_props: { onLoad: () => void; onShow: () => void }) => (
      <View>
        <Text>Card</Text>
      </View>
    );
    await render(<Card onLoad={onLoad} onShow={onShow} />);

    await fireEvent(screen.getByText('Card'), 'load', emptyEvent);
    await fireEvent(screen.getByText('Card'), 'show', emptyEvent);

    // External fact: in React Native, composite props are never called, and these events don't
    // bubble.
    expect(onLoad).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onShow).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('does not bubble to host element that does not emit the event (legacy: bubbles without a warning)', async () => {
    const onLoad = jest.fn();
    await render(
      // @ts-expect-error View does not have onLoad prop
      <View onLoad={onLoad}>
        <Text>Content</Text>
      </View>,
    );

    await fireEvent(screen.getByText('Content'), 'load', emptyEvent);

    // External fact: in React Native, load is a direct event, so it doesn't bubble.
    expect(onLoad).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('does not bubble load event to ImageBackground handler (legacy: bubbles without a warning)', async () => {
    const onLoad = jest.fn();
    await render(
      // oxlint-disable-next-line typescript/no-deprecated -- `ImageBackground` still works, so its events must bubble correctly
      <ImageBackground source={{ uri: 'https://example.com/image.png' }} onLoad={onLoad}>
        <Text>Caption</Text>
      </ImageBackground>,
    );

    await fireEvent(screen.getByText('Caption'), 'load', emptyEvent);

    // External fact: in React Native, load doesn't bubble, and ImageBackground passes `onLoad` to
    // its Image, which isn't an ancestor of the caption.
    expect(onLoad).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

test('fireEvent bubbles to a composite component through a keyed fragment with many children (legacy only)', async () => {
  configure({ eventSystem: 'legacy' });
  const onCustomEvent = jest.fn();
  const Wrapper = (_props: { onCustomEvent: () => void }) => (
    <React.Fragment key="fragment">
      <View testID="first" />
      <View testID="second" />
    </React.Fragment>
  );
  await render(<Wrapper onCustomEvent={onCustomEvent} />);

  await fireEvent(screen.getByTestId('second'), 'customEvent');

  expect(onCustomEvent).toHaveBeenCalledTimes(1);
});

describe('custom event types', () => {
  // External fact: `@react-native/jest-preset` mocks `requireNativeComponent()` and
  // `NativeComponentRegistry`, so third-party native components render as host elements with all
  // their props.
  test('dispatches a direct custom event to the target only (legacy: passes the event object as given)', async () => {
    const onPageSelected = jest.fn();
    const onParentPageSelected = jest.fn();
    await render(
      React.createElement(
        'RNCViewPager',
        { onPageSelected: onParentPageSelected },
        React.createElement('RNCViewPager', { testID: 'pager', onPageSelected }),
      ),
    );
    const pager = screen.getByTestId('pager');

    const event = { nativeEvent: { position: 1 }, dispatch: 'direct' };
    await fireEvent(pager, 'pageSelected', event);

    // External fact: React Native calls only the target's prop for direct events.
    expect(onParentPageSelected).not.toHaveBeenCalled();
    expect(onPageSelected).toHaveBeenCalledTimes(1);
    const received = (onPageSelected.mock.calls[0] as unknown[])[0] as SyntheticEvent;
    expect(received).toEqual(isModern() ? anySyntheticEvent : event);
    expect(received.nativeEvent).toEqual({ position: 1 });
    expect(received.type).toBe(isModern() ? 'pageselected' : undefined);
    expect(received.rnIsDirect).toBe(isModern() ? true : undefined);
    expect(received.target).toBe(isModern() ? pager : undefined);
  });

  test('dispatches a bubbling custom event through capture and bubble phases (legacy: calls only the nearest handler)', async () => {
    const calls: string[] = [];
    const getHandlers = (id: string) => ({
      onCustomGestureCapture: () => calls.push(`${id}.onCustomGestureCapture`),
      onCustomGesture: () => calls.push(`${id}.onCustomGesture`),
    });
    await render(
      <View {...getHandlers('parent')}>
        {React.createElement('RNCustomView', { testID: 'target', ...getHandlers('target') })}
      </View>,
    );

    await fireEvent(screen.getByTestId('target'), 'customGesture', {
      nativeEvent: {},
      dispatch: 'bubbling',
    });

    expect(calls).toEqual(
      isModern()
        ? [
            'parent.onCustomGestureCapture',
            'target.onCustomGestureCapture',
            'target.onCustomGesture',
            'parent.onCustomGesture',
          ]
        : ['target.onCustomGesture'],
    );
  });

  test('reaches the user callback through a wrapper that adapts the host prop', async () => {
    // External fact: `react-native-pager-view` passes its own handler to the host element, which
    // then calls the user's prop.
    type PageSelectedEvent = { nativeEvent: { position: number } };
    class PagerView extends React.Component<{
      testID?: string;
      onPageSelected?: (event: PageSelectedEvent) => void;
    }> {
      _onPageSelected = (event: PageSelectedEvent) => {
        this.props.onPageSelected?.(event);
      };

      render() {
        return React.createElement('RNCViewPager', {
          testID: this.props.testID,
          onPageSelected: this._onPageSelected,
        });
      }
    }

    const onPageSelected = jest.fn();
    await render(<PagerView testID="pager" onPageSelected={onPageSelected} />);

    await fireEvent(screen.getByTestId('pager'), 'pageSelected', {
      nativeEvent: { position: 3 },
      dispatch: 'direct',
    });

    expect(onPageSelected).toHaveBeenCalledTimes(1);
    expect(onPageSelected.mock.calls[0][0].nativeEvent).toEqual({ position: 3 });
  });

  test('throws for a custom event type without dispatch (legacy: calls the handler)', async () => {
    const onEndReached = jest.fn();
    // External fact: the Jest mock of `ScrollView` puts `FlatList`'s JavaScript callbacks, such as
    // `onEndReached`, on the host element.
    await render(
      <FlatList
        testID="list"
        data={['a']}
        renderItem={({ item }) => <Text>{item}</Text>}
        onEndReached={onEndReached}
      />,
    );

    const error = await getErrorMessage(
      fireEvent(screen.getByTestId('list'), 'endReached', {
        nativeEvent: { distanceFromEnd: 0 },
      }),
    );

    expect(error).toBe(
      isModern()
        ? 'Unable to fire a "endReached" event. React Native doesn\'t know "endReached". For a native event of a third-party component, pass dispatch: "direct" or "bubbling" in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. To call a handler prop directly, use UNSAFE_invokeHandler().'
        : undefined,
    );
    expect(onEndReached).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('dispatch overrides a bubbling built-in event type, skipping Pressability (legacy: calls only the nearest handler)', async () => {
    // External fact: the native map of `react-native-maps` declares `onPress` as a
    // `BubblingEventHandler`, so a tap reaches it as a native `press` event, not from Pressability.
    const calls: string[] = [];
    const getHandlers = (id: string) => ({
      onPressCapture: () => calls.push(`${id}.onPressCapture`),
      onPress: () => calls.push(`${id}.onPress`),
    });
    await render(
      <Pressable onPress={() => calls.push('pressable.onPress')}>
        {React.createElement(
          'AIRMapContainer',
          getHandlers('parent'),
          React.createElement('AIRMap', { testID: 'map', ...getHandlers('map') }),
        )}
      </Pressable>,
    );

    await fireEvent(screen.getByTestId('map'), 'press', {
      nativeEvent: { coordinate: { latitude: 1, longitude: 2 } },
      dispatch: 'bubbling',
    });

    expect(calls).toEqual(
      isModern()
        ? ['parent.onPressCapture', 'map.onPressCapture', 'map.onPress', 'parent.onPress']
        : ['map.onPress'],
    );
  });

  test('dispatch overrides a Pressability event type with a direct native event', async () => {
    const onLongPress = jest.fn();
    const onParentLongPress = jest.fn();
    await render(
      React.createElement(
        'AIRMapContainer',
        { onLongPress: onParentLongPress },
        React.createElement('AIRMap', { testID: 'map', onLongPress }),
      ),
    );
    const map = screen.getByTestId('map');

    await fireEvent(map, 'longPress', { nativeEvent: { x: 1 }, dispatch: 'direct' });

    expect(onParentLongPress).not.toHaveBeenCalled();
    expect(onLongPress).toHaveBeenCalledTimes(1);
    const received = onLongPress.mock.calls[0][0] as SyntheticEvent;
    expect(received.nativeEvent).toEqual({ x: 1 });
    expect(received.rnIsDirect).toBe(isModern() ? true : undefined);
    expect(received.target).toBe(isModern() ? map : undefined);
  });

  test('dispatch overrides a bubbling built-in event type with a direct one', async () => {
    const onFocus = jest.fn();
    const onParentFocus = jest.fn();
    await render(
      React.createElement(
        'RNCustomView',
        { onFocus: onParentFocus },
        React.createElement('RNCustomView', { testID: 'target', onFocus }),
      ),
    );

    await fireEvent(screen.getByTestId('target'), 'focus', { nativeEvent: {}, dispatch: 'direct' });

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onParentFocus).not.toHaveBeenCalled();
  });

  test('dispatch overrides a direct built-in event type with a bubbling one (legacy: calls only the nearest handler)', async () => {
    const onLayout = jest.fn();
    const onParentLayout = jest.fn();
    await render(
      React.createElement(
        'RNCustomView',
        { onLayout: onParentLayout },
        React.createElement('RNCustomView', { testID: 'target', onLayout }),
      ),
    );

    await fireEvent(screen.getByTestId('target'), 'layout', {
      nativeEvent: {},
      dispatch: 'bubbling',
    });

    expect(onLayout).toHaveBeenCalledTimes(1);
    expect(onParentLayout).toHaveBeenCalledTimes(isModern() ? 1 : 0);
  });

  test('fireEvent.press() with dispatch fires a native press event with the passed payload', async () => {
    const onPress = jest.fn();
    await render(React.createElement('AIRMap', { testID: 'map', onPress }));

    await fireEvent.press(screen.getByTestId('map'), {
      nativeEvent: { coordinate: { latitude: 1, longitude: 2 } },
      dispatch: 'bubbling',
    });

    expect(onPress).toHaveBeenCalledTimes(1);
    const { nativeEvent } = onPress.mock.calls[0][0];
    expect(nativeEvent).toMatchObject({ coordinate: { latitude: 1, longitude: 2 } });
    expect('pageX' in nativeEvent).toBe(!isModern());
  });

  test('dispatch on a Pressable calls no Pressability callback (legacy: calls onPress)', async () => {
    const onPress = jest.fn();
    await render(<Pressable testID="target" onPress={onPress} />);

    await fireEvent(screen.getByTestId('target'), 'press', {
      nativeEvent: {},
      dispatch: 'bubbling',
    });

    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test.each([
    ['capture', 'string "capture"'],
    [null, 'null'],
    [true, 'boolean true'],
  ])(
    'throws when dispatch is %p (legacy: passes it to the handler)',
    async (dispatch, description) => {
      const onPageSelected = jest.fn();
      await render(React.createElement('RNCViewPager', { testID: 'pager', onPageSelected }));

      const error = await getErrorMessage(
        fireEvent(screen.getByTestId('pager'), 'pageSelected', { nativeEvent: {}, dispatch }),
      );

      expect(error).toBe(
        isModern()
          ? `Unable to fire a "pageSelected" event. Expected "dispatch" to be "direct" or "bubbling", received ${description}.`
          : undefined,
      );
      expect(onPageSelected).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test('dispatches changeText with dispatch as a native event of the component', async () => {
    const onChangeText = jest.fn();
    await render(React.createElement('RNCustomInput', { testID: 'input', onChangeText }));

    await fireEvent(screen.getByTestId('input'), 'changeText', {
      nativeEvent: { text: 'Hello' },
      dispatch: 'direct',
    });

    expect(onChangeText).toHaveBeenCalledTimes(1);
    expect(onChangeText.mock.calls[0][0].nativeEvent).toEqual({ text: 'Hello' });
  });
});

describe('Pressability event types', () => {
  function logCallbacks(calls: string[], id: string) {
    const log = (name: string) => () => {
      calls.push(`${id}.${name}`);
    };
    return {
      onPress: log('onPress'),
      onPressIn: log('onPressIn'),
      onPressOut: log('onPressOut'),
      onLongPress: log('onLongPress'),
    };
  }

  test.each([
    ['press', 'onPress'],
    ['pressIn', 'onPressIn'],
    ['pressOut', 'onPressOut'],
    ['longPress', 'onLongPress'],
  ])('"%s" calls only %s of the responder', async (eventType, name) => {
    const calls: string[] = [];
    await render(
      <>
        <Pressable {...logCallbacks(calls, 'pressable')}>
          <Text>Pressable</Text>
        </Pressable>
        <TouchableOpacity {...logCallbacks(calls, 'touchable')}>
          <Text>Touchable</Text>
        </TouchableOpacity>
      </>,
    );

    await fireEvent(screen.getByText('Pressable'), eventType, emptyEvent);
    await fireEvent(screen.getByText('Touchable'), eventType, emptyEvent);

    expect(calls).toEqual([`pressable.${name}`, `touchable.${name}`]);
  });

  test('passes a responder event with default touch payload (legacy: passes the event object as given)', async () => {
    const onPressIn = jest.fn();
    await render(
      <Pressable testID="pressable" onPressIn={onPressIn}>
        <Text>Press me</Text>
      </Pressable>,
    );

    await fireEvent(screen.getByText('Press me'), 'pressIn', {
      nativeEvent: { pageX: 20 },
      timeStamp: 123,
    });

    const event = onPressIn.mock.calls[0][0];
    // External fact: React Native derives Pressability events from a touch.
    expect(event.nativeEvent).toEqual(
      isModern() ? getTouchPayload(true, { pageX: 20 }) : { pageX: 20 },
    );
    expect(event.timeStamp).toBe(123);
    if (!isModern()) return;
    expect(event.type).toBe('responderGrant');
    expect(event.dispatchConfig).toEqual({
      registrationName: 'onResponderGrant',
      dependencies: [],
    });
    // External fact: the responder system calls the handler without an event dispatch.
    expect(event.bubbles).toBe(false);
    expect(event.rnIsDirect).toBe(false);
    expect(event.target).toBe(screen.getByText('Press me'));
  });

  test('calls onLongPress without currentTarget (legacy: passes the event object as given)', async () => {
    let currentTarget: unknown;
    await render(
      <Pressable
        onLongPress={(event) => {
          currentTarget = event.currentTarget;
        }}
      >
        <Text>Press me</Text>
      </Pressable>,
    );

    await fireEvent(screen.getByText('Press me'), 'longPress', emptyEvent);

    // External fact: in React Native, Pressability calls `onLongPress` from a timer, after the
    // dispatch of the responder grant event.
    expect(currentTarget).toBe(isModern() ? null : undefined);
  });
});

test('fireEvent throws for custom event (onCustomEvent) on composite component (legacy: calls it)', async () => {
  const CustomComponent = ({ onCustomEvent }: { onCustomEvent: (data: string) => void }) => (
    <Pressable onPress={() => onCustomEvent('event data')}>
      <Text>Custom</Text>
    </Pressable>
  );
  const handler = jest.fn();
  await render(<CustomComponent onCustomEvent={handler} />);
  const error = await getErrorMessage(
    fireEvent(screen.getByText('Custom'), 'customEvent', 'event data'),
  );
  // External fact: React Native dispatches only native events, to host elements.
  expect(error).toBe(
    isModern()
      ? `Unable to fire a "customEvent" event. React Native doesn't know "customEvent". For a native event of a third-party component, pass dispatch: "direct" or "bubbling" in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. To call a handler prop directly, use UNSAFE_invokeHandler().`
      : undefined,
  );
  expect(handler.mock.calls).toEqual(isModern() ? [] : [['event data']]);
});

test('fireEvent throws for custom prop name (handlePress) on composite component (legacy: calls it)', async () => {
  const MyButton = ({ handlePress }: { handlePress: () => void }) => (
    <Pressable onPress={handlePress}>
      <Text>Button</Text>
    </Pressable>
  );
  const handler = jest.fn();
  await render(<MyButton handlePress={handler} />);
  const error = await getErrorMessage(fireEvent(screen.getByText('Button'), 'handlePress'));
  // External fact: React Native dispatches only native events, to host elements.
  expect(error).toBe(
    isModern()
      ? `Unable to fire a "handlePress" event. React Native doesn't know "handlePress". For a native event of a third-party component, pass dispatch: "direct" or "bubbling" in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. To call a handler prop directly, use UNSAFE_invokeHandler().`
      : undefined,
  );
  expect(handler).toHaveBeenCalledTimes(isModern() ? 0 : 1);
});

test('fireEvent calls handler on element when both element and parent have handlers', async () => {
  const childHandler = jest.fn();
  const parentHandler = jest.fn();
  await render(
    <Pressable onPress={parentHandler}>
      <Pressable testID="child" onPress={childHandler}>
        <Text>Press me</Text>
      </Pressable>
    </Pressable>,
  );
  await fireEvent.press(screen.getByTestId('child'));
  expect(childHandler).toHaveBeenCalledTimes(1);
  expect(parentHandler).not.toHaveBeenCalled();
});

test('fireEvent does nothing when element is unmounted', async () => {
  const onPress = jest.fn();
  const onFocus = jest.fn();
  const onChangeText = jest.fn();
  await render(
    <View>
      <Pressable testID="btn" onPress={onPress} />
      <TextInput testID="input" onFocus={onFocus} onChangeText={onChangeText} />
      <ScrollView testID="scroll" />
    </View>,
  );
  const button = screen.getByTestId('btn');
  const input = screen.getByTestId('input');
  const scrollView = screen.getByTestId('scroll');

  await screen.rerender(<View />);
  await fireEvent.press(button);
  await fireEvent(input, 'focus', emptyEvent);
  await fireEvent.changeText(input, 'Hello');
  await fireEvent.scroll(scrollView, verticalScrollEvent);

  expect(onPress).not.toHaveBeenCalled();
  expect(onFocus).not.toHaveBeenCalled();
  expect(onChangeText).not.toHaveBeenCalled();
  expect(nativeState.contentOffsetForInstance.get(scrollView)).toBeUndefined();
});

test('fireEvent warns about an unmounted element with eventDiagnostics', async () => {
  configure({ eventDiagnostics: true });
  const warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {});
  await render(
    <View>
      <View testID="view" />
    </View>,
  );
  const element = screen.getByTestId('view');

  await screen.rerender(<View />);
  await fireEvent.press(element);

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "Cannot fire the "press" event on an unmounted element. Query the element again after the update that removed it.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <View
        testID="view"
      />"
  `);
  warnSpy.mockRestore();
});

test.each([
  ['fireEvent()', (instance: TestInstance) => fireEvent(instance, 'focus', emptyEvent), 'focus'],
  ['fireEvent.press()', (instance: TestInstance) => fireEvent.press(instance), 'press'],
  [
    'fireEvent.changeText()',
    (instance: TestInstance) => fireEvent.changeText(instance, 'Hello'),
    'changeText',
  ],
  ['fireEvent.scroll()', (instance: TestInstance) => fireEvent.scroll(instance), 'scroll'],
  ['fireEvent.layout()', (instance: TestInstance) => fireEvent.layout(instance), 'layout'],
])(
  '%s throws a clear error without an element (legacy: throws a TypeError)',
  async (_, fire, eventType) => {
    await render(<View />);

    // @ts-expect-error: checks a value that the types do not permit
    const error = await getErrorMessage(fire(null));
    // External fact: the message of the TypeError depends on the JavaScript engine
    const expectedMessage = isModern()
      ? `Unable to fire a "${eventType}" event. Please provide a host element.`
      : /null.*parent/;
    expect(error).toMatch(expectedMessage);
  },
);

test('fireEvent throws with non-existent event name (legacy: does nothing)', async () => {
  await render(<Pressable testID="btn" />);
  const element = screen.getByTestId('btn');
  const outcome = await fireEvent(element, 'nonExistentEvent').then(
    (result) => ({ result }),
    (error: unknown) => ({ error: error instanceof Error ? error.message : error }),
  );
  // External fact: React Native never dispatches it, so no handler runs in either. Modern throws to
  // point out the mistake.
  expect(outcome).toStrictEqual(
    isModern()
      ? {
          error: `Unable to fire a "nonExistentEvent" event. React Native doesn't know "nonExistentEvent". For a native event of a third-party component, pass dispatch: "direct" or "bubbling" in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. To call a handler prop directly, use UNSAFE_invokeHandler().`,
        }
      : { result: undefined },
  );
});

test('fireEvent rejects with the handler error', async () => {
  const error = new Error('Handler error');
  const onPress = jest.fn(() => {
    throw error;
  });
  const onFocus = jest.fn(() => {
    throw error;
  });
  await render(
    <>
      <Pressable testID="btn" onPress={onPress} />
      <TextInput testID="input" onFocus={onFocus} />
    </>,
  );
  await expect(fireEvent.press(screen.getByTestId('btn'))).rejects.toThrow('Handler error');
  await expect(fireEvent(screen.getByTestId('input'), 'focus', emptyEvent)).rejects.toThrow(
    'Handler error',
  );
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(onFocus).toHaveBeenCalledTimes(1);
});

test('fireEvent renders state updates from the handler', async () => {
  function Counter() {
    const [count, setCount] = React.useState(0);
    return (
      <Text testID="text" onPress={() => setCount((value) => value + 1)}>
        Count: {count}
      </Text>
    );
  }

  await render(<Counter />);
  await fireEvent(screen.getByTestId('text'), 'press', emptyEvent);

  expect(screen.getByText('Count: 1')).toBeOnTheScreen();
});

describe('disabled elements', () => {
  test('does not fire on disabled Pressable', async () => {
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress} disabled={true}>
        <Text>Trigger</Text>
      </Pressable>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('does not fire on disabled TouchableOpacity', async () => {
    const onPress = jest.fn();
    await render(
      <TouchableOpacity onPress={onPress} disabled={true}>
        <Text>Trigger</Text>
      </TouchableOpacity>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('bubbles event past disabled inner to enabled outer Pressable', async () => {
    const handleInnerPress = jest.fn();
    const handleOuterPress = jest.fn();
    await render(
      <Pressable onPress={handleOuterPress}>
        <Pressable onPress={handleInnerPress} disabled={true}>
          <Text>Inner Trigger</Text>
        </Pressable>
      </Pressable>,
    );
    await fireEvent.press(screen.getByText('Inner Trigger'));
    expect(handleInnerPress).not.toHaveBeenCalled();
    expect(handleOuterPress).toHaveBeenCalledTimes(1);
  });

  test('bubbles event past disabled inner to enabled outer TouchableOpacity', async () => {
    const handleInnerPress = jest.fn();
    const handleOuterPress = jest.fn();
    await render(
      <TouchableOpacity onPress={handleOuterPress}>
        <TouchableOpacity onPress={handleInnerPress} disabled={true}>
          <Text>Inner Trigger</Text>
        </TouchableOpacity>
      </TouchableOpacity>,
    );
    await fireEvent.press(screen.getByText('Inner Trigger'));
    expect(handleInnerPress).not.toHaveBeenCalled();
    expect(handleOuterPress).toHaveBeenCalledTimes(1);
  });

  test('bubbles event past disabled Text to the Pressable (legacy: calls onPress of disabled Text)', async () => {
    const onTextPress = jest.fn();
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <Text onPress={onTextPress} disabled>
          Disabled
        </Text>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Disabled'));

    expect(onTextPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 1 : 0);
  });

  test.each([
    ['aria-disabled', { 'aria-disabled': true }],
    ['accessibilityState.disabled', { accessibilityState: { disabled: true } }],
  ])(
    'bubbles event past Text disabled by %s to the Pressable (legacy: calls onPress of Text)',
    async (_, disabledProps) => {
      const onTextPress = jest.fn();
      const onPress = jest.fn();
      await render(
        <Pressable onPress={onPress}>
          <Text onPress={onTextPress} {...disabledProps}>
            Disabled
          </Text>
        </Pressable>,
      );

      await fireEvent.press(screen.getByText('Disabled'));

      // External fact: React Native's `Text` falls back to these props when `disabled` is not set.
      expect(onTextPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
      expect(onPress).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    },
  );

  test('calls onPress of Text with disabled={false} over aria-disabled', async () => {
    const onPress = jest.fn();
    await render(
      <Text onPress={onPress} disabled={false} aria-disabled>
        Enabled
      </Text>,
    );

    await fireEvent.press(screen.getByText('Enabled'));

    // External fact: React Native's `Text` reads `disabled` first.
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('calls onPress of non-editable TextInput without bubbling to the Pressable (legacy: bubbles)', async () => {
    const onInputPress = jest.fn();
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <TextInput testID="input" onPress={onInputPress} editable={false} />
      </Pressable>,
    );

    await fireEvent.press(screen.getByTestId('input'));

    // External fact: on iOS, TextInput's Pressability claims the touch even when not editable, and
    // calls its `onPress`, as `editable={false}` only stops it from focusing.
    expect(onInputPress).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('ignores custom disabled prop on composite component (only respects native disabled)', async () => {
    const TestComponent = ({ onPress }: { onPress: () => void; disabled?: boolean }) => (
      <Pressable onPress={onPress}>
        <Text>Trigger Test</Text>
      </Pressable>
    );
    const handlePress = jest.fn();
    await render(<TestComponent onPress={handlePress} disabled={true} />);
    await fireEvent.press(screen.getByText('Trigger Test'));
    expect(handlePress).toHaveBeenCalledTimes(1);
  });
});

describe('unhandled event warning', () => {
  runInLegacyEventSystem();

  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    configure({ eventDiagnostics: true });
    warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  function getWarnings(): string[] {
    return warnSpy.mock.calls.map(([message]) => String(message).split('\n')[0]);
  }

  test('warns when the handler is on a disabled element', async () => {
    await render(
      <Pressable onPress={jest.fn()} disabled={true}>
        <Text>Trigger</Text>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Trigger'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on a disabled element.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessibilityState={
            {
              "disabled": true,
            }
          }
          accessible={true}
        >
          <Text>
            Trigger
          </Text>
        </View>"
    `);
  });

  test('warns when the handler is on a disabled TouchableOpacity', async () => {
    await render(
      <TouchableOpacity onPress={jest.fn()} disabled>
        <Text>Trigger</Text>
      </TouchableOpacity>,
    );

    await fireEvent.press(screen.getByText('Trigger'));

    expect(getWarnings()).toEqual(['Cannot fire the "press" event on a disabled element.']);
  });

  test('warns when the pressIn callback is on a disabled element', async () => {
    await render(<Pressable testID="pressable" onPressIn={jest.fn()} disabled />);

    await fireEvent(screen.getByTestId('pressable'), 'pressIn', emptyEvent);

    expect(getWarnings()).toEqual(['Cannot fire the "pressIn" event on a disabled element.']);
  });

  test('lists every disabled element the event skipped', async () => {
    await render(
      <Pressable testID="outer" onPress={jest.fn()} disabled={true}>
        <Pressable testID="inner" onPress={jest.fn()} disabled={true}>
          <Text>Trigger</Text>
        </Pressable>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Trigger'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on disabled elements.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessibilityState={
            {
              "disabled": true,
            }
          }
          accessible={true}
          testID="inner"
        >
          <Text>
            Trigger
          </Text>
        </View>

        <View
          accessibilityState={
            {
              "disabled": true,
            }
          }
          accessible={true}
          testID="outer"
        >
          <View
            accessibilityState={
              {
                "disabled": true,
              }
            }
            accessible={true}
            testID="inner"
          >
            <Text>
              Trigger
            </Text>
          </View>
        </View>"
    `);
  });

  test('warns when no element handles the event', async () => {
    await render(
      <View>
        <Text>Trigger</Text>
      </View>,
    );

    await fireEvent.press(screen.getByText('Trigger'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "No "onPress" handler found on the element or its ancestors.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <Text>
          Trigger
        </Text>"
    `);
  });

  test('warns when no element handles a native event', async () => {
    await render(
      <View>
        <View testID="view" />
      </View>,
    );

    await fireEvent(screen.getByTestId('view'), 'focus', emptyEvent);

    expect(getWarnings()).toEqual(['No "onFocus" handler found on the element or its ancestors.']);
  });

  // External fact: `Pressable` always passes its own `onPressIn` and `onPressOut`, which update the
  // pressed state.
  test('warns when no element has the longPress callback', async () => {
    await render(<Pressable testID="pressable" onPress={jest.fn()} />);

    await fireEvent(screen.getByTestId('pressable'), 'longPress', emptyEvent);

    expect(getWarnings()).toEqual([
      'No "onLongPress" handler found on the element or its ancestors.',
    ]);
  });

  test('warns when an ancestor has only a capture handler, as no capture handlers are called', async () => {
    await render(
      // External fact: `View` types include `onFocusCapture` only since React Native 0.88.
      <View {...{ onFocusCapture: jest.fn() }}>
        <View testID="view" />
      </View>,
    );

    await fireEvent(screen.getByTestId('view'), 'focus', emptyEvent);

    expect(getWarnings()).toEqual(['No "onFocus" handler found on the element or its ancestors.']);
  });

  test('does not warn when the event bubbles to an enabled parent', async () => {
    await render(
      <Pressable onPress={jest.fn()}>
        <Pressable onPress={jest.fn()} disabled={true}>
          <Text>Inner Trigger</Text>
        </Pressable>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Inner Trigger'));

    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('warns when the handler is blocked by pointerEvents="none" on an ancestor', async () => {
    await render(
      <View testID="overlay" pointerEvents="none">
        <Pressable testID="btn" onPress={jest.fn()} />
      </View>,
    );

    await fireEvent.press(screen.getByTestId('btn'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on an element blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessible={true}
          testID="btn"
        />

      Blocked by:

        <View
          pointerEvents="none"
          testID="overlay"
        />"
    `);
  });

  test('warns when multiple handlers are blocked by pointerEvents="none" on an ancestor', async () => {
    await render(
      <View testID="overlay" pointerEvents="none">
        <Pressable testID="outer" onPress={jest.fn()}>
          <Pressable testID="inner" onPress={jest.fn()} />
        </Pressable>
      </View>,
    );

    await fireEvent.press(screen.getByTestId('inner'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on elements blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessible={true}
          testID="inner"
        />

        <View
          accessible={true}
          testID="outer"
        >
          <View
            accessible={true}
            testID="inner"
          />
        </View>

      Blocked by:

        <View
          pointerEvents="none"
          testID="overlay"
        />"
    `);
  });

  test('reports pointerEvents rather than disabled when both block the handler', async () => {
    await render(
      <View testID="overlay" pointerEvents="none">
        <Pressable testID="btn" onPress={jest.fn()} disabled={true} />
      </View>,
    );

    await fireEvent.press(screen.getByTestId('btn'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on an element blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessibilityState={
            {
              "disabled": true,
            }
          }
          accessible={true}
          testID="btn"
        />

      Blocked by:

        <View
          pointerEvents="none"
          testID="overlay"
        />"
    `);
  });

  test('reports the element that blocks with pointerEvents', async () => {
    await render(
      <View testID="box-only" pointerEvents="box-only">
        <View>
          <Pressable testID="inside-box-only" onPress={jest.fn()} />
        </View>
        <Pressable testID="box-none" pointerEvents="box-none" onPress={jest.fn()} />
      </View>,
    );

    await fireEvent.press(screen.getByTestId('inside-box-only'));
    await fireEvent.press(screen.getByTestId('box-none'));

    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on an element blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessible={true}
          testID="inside-box-only"
        />

      Blocked by:

        <View
          pointerEvents="box-only"
          testID="box-only"
        />"
    `);
    expect(warnSpy.mock.calls[1][0]).toMatchInlineSnapshot(`
      "Cannot fire the "press" event on an element blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          accessible={true}
          pointerEvents="box-none"
          testID="box-none"
        />

      Blocked by:

        <View
          accessible={true}
          pointerEvents="box-none"
          testID="box-none"
        />"
    `);
  });

  test('reports non-editable TextInput for events not affected by pointerEvents', async () => {
    await render(
      <View pointerEvents="none">
        <TextInput testID="input" editable={false} onChangeText={jest.fn()} />
      </View>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(
      /^Cannot fire the "changeText" event on a non-editable TextInput\./,
    );
  });

  test('does not warn when the responder declines the touch', async () => {
    const onPress = jest.fn();
    // @ts-expect-error Host View does not declare `onPress`.
    await render(<View testID="view" onStartShouldSetResponder={() => false} onPress={onPress} />);

    await fireEvent.press(screen.getByTestId('view'));

    expect(onPress).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('warns when a responder without Pressability claims the touch (legacy: calls onPress of the ancestor)', async () => {
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <View onStartShouldSetResponder={() => true}>
          <Text>Trigger</Text>
        </View>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Trigger'));

    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 1 : 0);
  });

  test('warns when the handler is blocked by non-editable TextInput', async () => {
    await render(<TextInput testID="input" editable={false} onChangeText={jest.fn()} />);

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "changeText" event on a non-editable TextInput.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <TextInput
          editable={false}
          testID="input"
        />"
    `);
  });

  test('warns when "press" is fired on non-editable TextInput', async () => {
    const onPress = jest.fn();
    await render(<TextInput testID="input" editable={false} onPress={onPress} />);

    await fireEvent(screen.getByTestId('input'), 'press', emptyEvent);

    expect(onPress).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(
      /^Cannot fire the "press" event on a non-editable TextInput\./,
    );
  });

  test.each([
    ['focus', 'onFocus'],
    ['blur', 'onBlur'],
  ])('warns when "%s" is fired on non-editable TextInput', async (eventType, handlerName) => {
    const handler = jest.fn();
    await render(<TextInput testID="input" editable={false} {...{ [handlerName]: handler }} />);

    await fireEvent(screen.getByTestId('input'), eventType, emptyEvent);

    expect(handler).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(
      new RegExp(`^Cannot fire the "${eventType}" event on a non-editable TextInput\\.`),
    );
  });

  test('names the non-editable TextInput when the handler is on its parent', async () => {
    const onFocus = jest.fn();
    // External fact: `View` types include `onFocus` only since React Native 0.88.
    const focusProps = { onFocus };
    await render(
      <View testID="parent" {...focusProps}>
        <TextInput testID="input" editable={false} />
      </View>,
    );

    await fireEvent(screen.getByTestId('input'), 'focus', emptyEvent);

    expect(onFocus).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "Cannot fire the "focus" event on a non-editable TextInput.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <TextInput
          editable={false}
          testID="input"
        />"
    `);
  });

  test('reports disabled elements when they include a non-editable TextInput', async () => {
    const onInputPress = jest.fn();
    await render(
      <Pressable onPress={jest.fn()} disabled={true}>
        <TextInput testID="input" editable={false} onPress={onInputPress} />
      </Pressable>,
    );

    await fireEvent.press(screen.getByTestId('input'));

    expect(onInputPress).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatch(
      /^Cannot fire the "press" event on disabled elements\./,
    );
  });

  test('warns when element has no onLayout handler and layout event has no layout', async () => {
    await render(<View testID="view" />);

    await fireEvent(screen.getByTestId('view'), 'layout', { nativeEvent: {} });

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "No "onLayout" handler found on the element or its ancestors.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <View
          testID="view"
        />"
    `);
  });

  test('does not warn when the event updates native state', async () => {
    await render(
      <>
        <TextInput testID="input" />
        <ScrollView testID="scroll" />
      </>,
    );

    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');
    await fireEvent.scroll(screen.getByTestId('scroll'), verticalScrollEvent);

    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('warns only that the element is unmounted when it is also disabled', async () => {
    await render(
      <View>
        <Pressable testID="pressable" onPress={jest.fn()} disabled />
        <TextInput testID="input" editable={false} />
        <View testID="view" />
      </View>,
    );
    const pressable = screen.getByTestId('pressable');
    const input = screen.getByTestId('input');
    const view = screen.getByTestId('view');
    await screen.rerender(<View />);

    await fireEvent.press(pressable);
    await fireEvent.changeText(input, 'Hello');
    await fireEvent(view, 'focus', emptyEvent);

    const messages = warnSpy.mock.calls.map(([message]) => String(message).split('\n')[0]);
    expect(messages).toEqual(
      ['press', 'changeText', 'focus'].map(
        (eventType) =>
          `Cannot fire the "${eventType}" event on an unmounted element. Query the element again after the update that removed it.`,
      ),
    );
  });

  test('does not warn when eventDiagnostics is turned off', async () => {
    configure({ eventDiagnostics: false });
    await render(
      <View>
        <Pressable testID="disabled" onPress={jest.fn()} disabled={true}>
          <Text>Disabled</Text>
        </Pressable>
        <Text>No handler</Text>
        <TextInput testID="input" editable={false} />
      </View>,
    );

    await fireEvent.press(screen.getByText('Disabled'));
    await fireEvent(screen.getByTestId('disabled'), 'pressIn', emptyEvent);
    await fireEvent.press(screen.getByText('No handler'));
    await fireEvent(screen.getByText('No handler'), 'focus', emptyEvent);
    await fireEvent.layout(screen.getByText('No handler'));
    await fireEvent.scroll(screen.getByText('No handler'));
    await fireEvent.changeText(screen.getByTestId('input'), 'Hello');

    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe('pointerEvents prop', () => {
  test('does not fire inside View with pointerEvents="none"', async () => {
    const onPress = jest.fn();
    await render(
      <View pointerEvents="none">
        <Pressable testID="btn" onPress={onPress} />
      </View>,
    );
    await fireEvent.press(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('does not fire inside View with pointerEvents="none" set in style', async () => {
    const onPress = jest.fn();
    await render(
      <View style={{ pointerEvents: 'none' }}>
        <Pressable testID="btn" onPress={onPress} />
      </View>,
    );
    await fireEvent.press(screen.getByTestId('btn'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('does not fire inside View with pointerEvents="box-only"', async () => {
    const onPress = jest.fn();
    await render(
      <View pointerEvents="box-only">
        <Pressable onPress={onPress}>
          <Text>Trigger</Text>
        </Pressable>
      </View>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('fires inside View with pointerEvents="box-none"', async () => {
    const onPress = jest.fn();
    await render(
      <View pointerEvents="box-none">
        <Pressable onPress={onPress}>
          <Text>Trigger</Text>
        </Pressable>
      </View>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('fires inside View with pointerEvents="auto"', async () => {
    const onPress = jest.fn();
    await render(
      <View pointerEvents="auto">
        <Pressable onPress={onPress}>
          <Text>Trigger</Text>
        </Pressable>
      </View>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does not fire deeply inside View with pointerEvents="box-only"', async () => {
    const onPress = jest.fn();
    await render(
      <View pointerEvents="box-only">
        <View>
          <Pressable onPress={onPress}>
            <Text>Trigger</Text>
          </Pressable>
        </View>
      </View>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('fires non-pointer events inside View with pointerEvents="box-none"', async () => {
    const onLayout = jest.fn();
    await render(<View testID="view" pointerEvents="box-none" onLayout={onLayout} />);
    await fireEvent(screen.getByTestId('view'), 'layout', layoutEvent);
    expect(onLayout).toHaveBeenCalled();
  });

  test('fires on Pressable with pointerEvents="box-only" on itself', async () => {
    const onPress = jest.fn();
    await render(<Pressable testID="pressable" pointerEvents="box-only" onPress={onPress} />);
    await fireEvent.press(screen.getByTestId('pressable'));
    expect(onPress).toHaveBeenCalled();
  });

  test('moves the touch from a child to the Pressable with pointerEvents="box-only" (legacy: passes a stub target)', async () => {
    const onTextPress = jest.fn();
    const onPress = jest.fn();
    await render(
      <Pressable testID="pressable" pointerEvents="box-only" onPress={onPress}>
        <Text onPress={onTextPress}>Press me</Text>
      </Pressable>,
    );

    await fireEvent.press(screen.getByText('Press me'));

    expect(onTextPress).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
    // External fact: in React Native, the touch targets the Pressable.
    expect(onPress.mock.calls[0][0].target).toEqual(
      isModern() ? screen.getByTestId('pressable') : {},
    );
  });
});

describe('touch events', () => {
  test.each([
    ['touchStart', true],
    ['touchMove', true],
    ['touchEnd', false],
    ['touchCancel', false],
  ] as const)(
    '"%s" gets a default touch payload (legacy: passes the event object as given)',
    async (eventType, isActive) => {
      const handler = jest.fn();
      await render(<View testID="view" {...{ [getEventHandlerName(eventType)]: handler }} />);

      await fireEvent(screen.getByTestId('view'), eventType);

      // External fact: in React Native, `touches` has the touch until it ends.
      expect(handler.mock.calls).toEqual(isModern() ? [[anySyntheticEvent]] : [[]]);
      expect(handler.mock.calls[0][0]?.nativeEvent).toEqual(
        isModern() ? getTouchPayload(isActive) : undefined,
      );
    },
  );

  test('deep merges the passed nativeEvent onto the default touch payload (legacy: passes it as given)', async () => {
    const onTouchMove = jest.fn();
    await render(<View testID="view" onTouchMove={onTouchMove} />);

    await fireEvent(screen.getByTestId('view'), 'touchMove', {
      nativeEvent: { pageX: 110, pageY: 120 },
    });

    expect(onTouchMove.mock.calls[0][0].nativeEvent).toEqual(
      isModern() ? getTouchPayload(true, { pageX: 110, pageY: 120 }) : { pageX: 110, pageY: 120 },
    );
  });

  test('keeps touch arrays of the passed nativeEvent', async () => {
    const onTouchEnd = jest.fn();
    await render(<View testID="view" onTouchEnd={onTouchEnd} />);
    const touches = [{ identifier: 1, pageX: 5, pageY: 5 }];

    await fireEvent(screen.getByTestId('view'), 'touchEnd', { nativeEvent: { touches } });

    expect(onTouchEnd.mock.calls[0][0].nativeEvent.touches).toEqual(touches);
    expect(onTouchEnd.mock.calls[0][0].nativeEvent.changedTouches).toEqual(
      isModern() ? [defaultTouch] : undefined,
    );
  });

  test('takes timeStamp from the touch timestamp', async () => {
    const onTouchStart = jest.fn();
    await render(<View testID="view" onTouchStart={onTouchStart} />);

    const nowSpy = jest.spyOn(performance, 'now').mockReturnValue(456);
    await fireEvent(screen.getByTestId('view'), 'touchStart', {});
    nowSpy.mockRestore();

    expect(onTouchStart.mock.calls[0][0].nativeEvent?.timestamp).toBe(isModern() ? 456 : undefined);
    expect(onTouchStart.mock.calls[0][0].timeStamp).toBe(isModern() ? 456 : undefined);
  });

  test('passes the nativeEvent as given with dispatch', async () => {
    const onTouchStart = jest.fn();
    await render(<View testID="view" onTouchStart={onTouchStart} />);

    await fireEvent(screen.getByTestId('view'), 'touchStart', {
      nativeEvent: { pageX: 1 },
      dispatch: 'direct',
    });

    expect(onTouchStart.mock.calls[0][0].nativeEvent).toEqual({ pageX: 1 });
  });

  // External fact: `ToggleDistanceUnitButton` in the Expensify app detects a drag like this, and
  // its tests fire `touchEnd` without an event object.
  function DragAwareButton({ onPress }: { onPress: () => void }) {
    const start = React.useRef<{ x: number; y: number } | null>(null);
    return (
      <Pressable
        testID="button"
        onTouchStart={(event) => {
          start.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
        }}
        onTouchMove={(event) => {
          if (
            start.current != null &&
            (Math.abs(event.nativeEvent.pageX - start.current.x) > 1 ||
              Math.abs(event.nativeEvent.pageY - start.current.y) > 1)
          ) {
            start.current = null;
          }
        }}
        onTouchEnd={() => {
          if (start.current != null) {
            onPress();
          }
          start.current = null;
        }}
      />
    );
  }

  test('runs a tap from touch handlers', async () => {
    const onPress = jest.fn();
    await render(<DragAwareButton onPress={onPress} />);
    const button = screen.getByTestId('button');

    await fireEvent(button, 'touchStart', { nativeEvent: { pageX: 100, pageY: 100 } });
    await fireEvent(button, 'touchEnd');

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('runs a drag from touch handlers', async () => {
    const onPress = jest.fn();
    await render(<DragAwareButton onPress={onPress} />);
    const button = screen.getByTestId('button');

    await fireEvent(button, 'touchStart', { nativeEvent: { pageX: 100, pageY: 100 } });
    await fireEvent(button, 'touchMove', { nativeEvent: { pageX: 110, pageY: 110 } });
    await fireEvent(button, 'touchEnd');

    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('touch event hit testing', () => {
  test('moves touchStart from View with pointerEvents="none" to its parent (legacy: fires on the View)', async () => {
    const onParentTouchStart = jest.fn();
    const onTouchStart = jest.fn();
    await render(
      <View testID="parent" onTouchStart={onParentTouchStart}>
        <View testID="view" pointerEvents="none" onTouchStart={onTouchStart} />
      </View>,
    );

    await fireEvent(screen.getByTestId('view'), 'touchStart', emptyEvent);

    // External fact: in React Native, hit testing skips the View, so the touch targets its parent.
    expect(onTouchStart).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onParentTouchStart).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    expect(onParentTouchStart.mock.calls[0]?.[0].target).toBe(
      isModern() ? screen.getByTestId('parent') : undefined,
    );
  });

  test('drops touchStart when pointerEvents="none" blocks every element (legacy: fires on the View)', async () => {
    const onTouchStart = jest.fn();
    await render(<View testID="view" pointerEvents="none" onTouchStart={onTouchStart} />);

    await fireEvent(screen.getByTestId('view'), 'touchStart', emptyEvent);

    expect(onTouchStart).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('drops touchStart on View with pointerEvents="box-none" (legacy: fires on the View)', async () => {
    const onTouchStart = jest.fn();
    await render(<View testID="view" pointerEvents="box-none" onTouchStart={onTouchStart} />);

    await fireEvent(screen.getByTestId('view'), 'touchStart', emptyEvent);

    // External fact: in React Native, the View is never the touch target, and has no ancestor.
    expect(onTouchStart).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('fires touchStart on child of View with pointerEvents="box-none" (legacy: calls only the child)', async () => {
    const onParentTouchStart = jest.fn();
    const onTouchStart = jest.fn();
    await render(
      <View pointerEvents="box-none" onTouchStart={onParentTouchStart}>
        <View testID="child" onTouchStart={onTouchStart} />
      </View>,
    );

    await fireEvent(screen.getByTestId('child'), 'touchStart', emptyEvent);

    // External fact: in React Native, the child is the target, and the event bubbles to the parent.
    expect(onTouchStart).toHaveBeenCalledTimes(1);
    expect(onParentTouchStart).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    expect(onTouchStart.mock.calls[0]?.[0].target).toBe(
      isModern() ? screen.getByTestId('child') : undefined,
    );
  });

  test('moves touchStart from child to View with pointerEvents="box-only" (legacy: fires on the child)', async () => {
    const onParentTouchStart = jest.fn();
    const onTouchStart = jest.fn();
    await render(
      <View testID="parent" pointerEvents="box-only" onTouchStart={onParentTouchStart}>
        <View testID="child" onTouchStart={onTouchStart} />
      </View>,
    );

    await fireEvent(screen.getByTestId('child'), 'touchStart', emptyEvent);

    expect(onTouchStart).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onParentTouchStart).toHaveBeenCalledTimes(isModern() ? 1 : 0);
    expect(onParentTouchStart.mock.calls[0]?.[0].target).toBe(
      isModern() ? screen.getByTestId('parent') : undefined,
    );
  });

  test('moves pointerDown from View with pointerEvents="none" to its parent (legacy: fires on the View)', async () => {
    const onParentPointerDown = jest.fn();
    const onPointerDown = jest.fn();
    await render(
      <View onPointerDown={onParentPointerDown}>
        <View testID="view" pointerEvents="none" onPointerDown={onPointerDown} />
      </View>,
    );

    await fireEvent(screen.getByTestId('view'), 'pointerDown', emptyEvent);

    expect(onPointerDown).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onParentPointerDown).toHaveBeenCalledTimes(isModern() ? 1 : 0);
  });

  test('fires touch event with dispatch on View with pointerEvents="none"', async () => {
    const onTouchStart = jest.fn();
    await render(<View testID="view" pointerEvents="none" onTouchStart={onTouchStart} />);

    // External fact: a native component that declares its own event decides when to emit it.
    await fireEvent(screen.getByTestId('view'), 'touchStart', {
      nativeEvent: {},
      dispatch: 'bubbling',
    });

    expect(onTouchStart).toHaveBeenCalledTimes(1);
  });

  test('fires focus inside View with pointerEvents="none"', async () => {
    const onFocus = jest.fn();
    await render(
      <View pointerEvents="none">
        <TextInput testID="input" onFocus={onFocus} />
      </View>,
    );

    await fireEvent(screen.getByTestId('input'), 'focus', emptyEvent);

    // External fact: `pointerEvents` affects only touches. The input can still get focus, e.g. from
    // a keyboard.
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  test('fires touchStart on disabled Pressable', async () => {
    const onPress = jest.fn();
    const onTouchStart = jest.fn();
    await render(
      <Pressable testID="pressable" disabled onPress={onPress} onTouchStart={onTouchStart} />,
    );

    await fireEvent(screen.getByTestId('pressable'), 'touchStart', emptyEvent);

    // External fact: on iOS, only Pressability checks `disabled`. Raw touch events reach the
    // element even though its touch responder declines the touch.
    expect(onTouchStart).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('display: none', () => {
  test('does not press inside View with display: none (legacy: presses)', async () => {
    const onPress = jest.fn();
    await render(
      <View style={{ display: 'none' }}>
        <Pressable testID="pressable" onPress={onPress} />
      </View>,
    );

    await fireEvent.press(screen.getByTestId('pressable', { includeHiddenElements: true }));

    // External fact: in React Native, a hidden view has no frame, so nothing in it can be touched.
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('drops touchStart on View with display: none instead of moving it to the parent (legacy: fires on the View)', async () => {
    const onParentTouchStart = jest.fn();
    const onTouchStart = jest.fn();
    await render(
      <View onTouchStart={onParentTouchStart}>
        <View testID="view" style={{ display: 'none' }} onTouchStart={onTouchStart} />
      </View>,
    );

    await fireEvent(
      screen.getByTestId('view', { includeHiddenElements: true }),
      'touchStart',
      emptyEvent,
    );

    // External fact: a hidden view covers no area of its parent, unlike a view with
    // `pointerEvents="none"`.
    expect(onTouchStart).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onParentTouchStart).not.toHaveBeenCalled();
  });

  test('does not press an element that became hidden after it was queried (legacy: presses)', async () => {
    const onPress = jest.fn();
    function Screen({ hidden }: { hidden: boolean }) {
      return (
        <View style={hidden ? { display: 'none' } : undefined}>
          <Pressable testID="pressable" onPress={onPress} />
        </View>
      );
    }

    await render(<Screen hidden={false} />);
    const pressable = screen.getByTestId('pressable');
    await screen.rerender(<Screen hidden />);

    await fireEvent.press(pressable);

    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });
});

describe('disabled Switch', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('does not dispatch change (legacy: dispatches change)', async () => {
    // External fact: the native value command of `Switch` logs an error in Jest.
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onChange = jest.fn();
    const onValueChange = jest.fn();
    await render(
      <Switch testID="switch" disabled onChange={onChange} onValueChange={onValueChange} />,
    );

    await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });

    // External fact: on a device, a disabled Switch can't be toggled.
    expect(onChange).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onValueChange).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('does not dispatch change on Android (legacy: dispatches change)', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onChange = jest.fn();
    await render(<Switch testID="switch" disabled onChange={onChange} />);
    expect(screen.getByTestId('switch').type).toBe('AndroidSwitch');

    await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });

    expect(onChange).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });

  test('dispatches change to an enabled Switch on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const onValueChange = jest.fn();
    await render(<Switch testID="switch" onValueChange={onValueChange} />);

    await fireEvent(screen.getByTestId('switch'), 'change', { nativeEvent: { value: true } });

    expect(onValueChange).toHaveBeenCalledWith(true);
  });
});

describe('non-editable TextInput', () => {
  function WrappedTextInput(props: TextInputProps) {
    return <TextInput {...props} />;
  }

  function DoubleWrappedTextInput(props: TextInputProps) {
    return <WrappedTextInput {...props} />;
  }

  test('does not dispatch focus, changeText or submitEditing, but dispatches layout', async () => {
    const onFocus = jest.fn();
    const onChangeText = jest.fn();
    const onSubmitEditing = jest.fn();
    const onLayout = jest.fn();

    await render(
      <TextInput
        editable={false}
        testID="input"
        onFocus={onFocus}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        onLayout={onLayout}
      />,
    );

    const input = screen.getByTestId('input');
    await fireEvent(input, 'focus', emptyEvent);
    await fireEvent.changeText(input, 'Text');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: 'Text' } });
    await fireEvent(input, 'layout', layoutEvent);

    // External fact: on a device, a non-editable TextInput can't be focused or submitted.
    expect(onFocus).not.toHaveBeenCalled();
    expect(onChangeText).not.toHaveBeenCalled();
    expect(onSubmitEditing).not.toHaveBeenCalled();
    // External fact: React Native passes a `SyntheticEvent`.
    expect(onLayout.mock.calls).toEqual([[isModern() ? anySyntheticEvent : layoutEvent]]);
    expect(onLayout.mock.calls[0][0]).toMatchObject(layoutEvent);
  });

  test('does not dispatch focus or submitEditing from nested Text child, nor bubble layout (legacy: bubbles layout)', async () => {
    const warnSpy = jest.spyOn(_console, 'warn').mockImplementation(() => {});
    const onFocus = jest.fn();
    const onChangeText = jest.fn();
    const onSubmitEditing = jest.fn();
    const onLayout = jest.fn();

    await render(
      <TextInput
        editable={false}
        testID="input"
        onFocus={onFocus}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        onLayout={onLayout}
      >
        <Text>Nested Text</Text>
      </TextInput>,
    );

    const subject = screen.getByText('Nested Text');
    await fireEvent(subject, 'focus', emptyEvent);
    const changeTextError = await getErrorMessage(fireEvent.changeText(subject, 'Text'));
    await fireEvent(subject, 'submitEditing', {
      nativeEvent: { text: 'Text' },
    });
    await fireEvent(subject, 'layout', layoutEvent);

    // External fact: on a device, a non-editable TextInput can't be focused or submitted. Modern
    // emits them from the TextInput, as the nested Text isn't a native view.
    expect(onFocus).not.toHaveBeenCalled();
    expect(onSubmitEditing).not.toHaveBeenCalled();
    expect(changeTextError).toBe(
      isModern()
        ? 'Unable to fire a "changeText" event. Expected a host "TextInput" element, received "Text".'
        : undefined,
    );
    expect(onChangeText).not.toHaveBeenCalled();
    // External fact: in React Native, layout is a direct event, so it doesn't reach the parent
    // TextInput.
    expect(onLayout.mock.calls).toEqual(isModern() ? [] : [[layoutEvent]]);
    expect(warnSpy).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    warnSpy.mockRestore();
  });

  test.each([
    ['WrappedTextInput', WrappedTextInput],
    ['DoubleWrappedTextInput', DoubleWrappedTextInput],
  ])('does not dispatch focus, changeText or submitEditing on %s', async (_, Component) => {
    const onFocus = jest.fn();
    const onChangeText = jest.fn();
    const onSubmitEditing = jest.fn();
    const onLayout = jest.fn();

    await render(
      <Component
        editable={false}
        testID="input"
        onFocus={onFocus}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        onLayout={onLayout}
      />,
    );

    const input = screen.getByTestId('input');
    await fireEvent(input, 'focus', emptyEvent);
    await fireEvent.changeText(input, 'Text');
    await fireEvent(input, 'submitEditing', { nativeEvent: { text: 'Text' } });
    await fireEvent(input, 'layout', layoutEvent);

    // External fact: on a device, a non-editable TextInput can't be focused or submitted.
    expect(onFocus).not.toHaveBeenCalled();
    expect(onChangeText).not.toHaveBeenCalled();
    expect(onSubmitEditing).not.toHaveBeenCalled();
    // External fact: React Native passes a `SyntheticEvent`.
    expect(onLayout.mock.calls).toEqual([[isModern() ? anySyntheticEvent : layoutEvent]]);
    expect(onLayout.mock.calls[0][0]).toMatchObject(layoutEvent);
  });

  test('fires layout event', async () => {
    const onLayout = jest.fn();
    await render(<TextInput testID="input" editable={false} onLayout={onLayout} />);
    await fireEvent(screen.getByTestId('input'), 'layout', layoutEvent);
    expect(onLayout).toHaveBeenCalled();
  });

  test('fires scroll event', async () => {
    const onScroll = jest.fn();
    await render(<TextInput testID="input" editable={false} onScroll={onScroll} />);
    await fireEvent(screen.getByTestId('input'), 'scroll', verticalScrollEvent);
    expect(onScroll).toHaveBeenCalled();
  });

  test('fires selectionChange (legacy: blocks it)', async () => {
    const onSelectionChange = jest.fn();
    await render(
      <TextInput testID="input" editable={false} multiline onSelectionChange={onSelectionChange} />,
    );

    await fireEvent(screen.getByTestId('input'), 'selectionChange', {
      nativeEvent: { selection: { start: 0, end: 4 } },
    });

    // External fact: on iOS, a non-editable multiline TextInput emits selection changes.
    expect(onSelectionChange).toHaveBeenCalledTimes(isModern() ? 1 : 0);
  });
});

describe('editable TextInput with nested Text', () => {
  test('emits focus from the TextInput (legacy: passes the event object as given)', async () => {
    const onFocus = jest.fn();
    await render(
      <TextInput testID="input" onFocus={onFocus}>
        <Text>Nested Text</Text>
      </TextInput>,
    );

    await fireEvent(screen.getByText('Nested Text'), 'focus', emptyEvent);

    expect(onFocus).toHaveBeenCalledTimes(1);
    // External fact: in React Native, the nested Text isn't a native view.
    expect(onFocus.mock.calls[0][0].target).toEqual(
      isModern() ? screen.getByTestId('input') : undefined,
    );
  });
});

describe('responder system', () => {
  test('respects disabled prop through composite wrappers', async () => {
    function TestChildTouchableComponent({
      onPress,
      someProp,
    }: {
      onPress: () => void;
      someProp: boolean;
    }) {
      return (
        <View>
          <Pressable onPress={onPress} disabled={someProp}>
            <Text>Trigger</Text>
          </Pressable>
        </View>
      );
    }
    const handlePress = jest.fn();
    await render(
      <View>
        <TestChildTouchableComponent onPress={handlePress} someProp={true} />
      </View>,
    );
    await fireEvent.press(screen.getByText('Trigger'));
    expect(handlePress).not.toHaveBeenCalled();
  });

  test('passes the touch to an ancestor when the responder declines it', async () => {
    const onViewPress = jest.fn();
    const onPress = jest.fn();
    await render(
      <Pressable onPress={onPress}>
        <View
          testID="view"
          onStartShouldSetResponder={() => false}
          {...{ testOnly_onPress: onViewPress }}
        />
      </Pressable>,
    );

    await fireEvent.press(screen.getByTestId('view'));

    expect(onViewPress).not.toHaveBeenCalled();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  test('does not call onPress when a responder without Pressability claims the touch (legacy: calls onPress of the ancestor)', async () => {
    const onPress = jest.fn();
    const onPanResponderGrant = jest.fn();
    const Draggable = () => {
      const panResponder = React.useRef(
        PanResponder.create({ onStartShouldSetPanResponder: () => true, onPanResponderGrant }),
      ).current;
      return <View testID="draggable" {...panResponder.panHandlers} />;
    };
    await render(
      <Pressable onPress={onPress}>
        <Draggable />
      </Pressable>,
    );

    await fireEvent.press(screen.getByTestId('draggable'));

    // External fact: in React Native, the `PanResponder` keeps the touch from its ancestors.
    expect(onPress).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    expect(onPanResponderGrant).not.toHaveBeenCalled();
  });

  test.each(['press', 'pressIn', 'pressOut', 'longPress'] as const)(
    'does not call the Pressable handler when TextInput without one claims "%s" (legacy: calls it)',
    async (eventType) => {
      const handler = jest.fn();
      await render(
        <Pressable {...{ [getEventHandlerName(eventType)]: handler }}>
          <TextInput testID="input" />
        </Pressable>,
      );

      await fireEvent(screen.getByTestId('input'), eventType, emptyEvent);

      // External fact: in React Native, the TextInput claims the touch.
      expect(handler).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test.each(['press', 'pressIn', 'pressOut', 'longPress'] as const)(
    'does not call the Pressable handler when Text without one claims "%s" (legacy: calls it)',
    async (eventType) => {
      const handler = jest.fn();
      const textHandlerName = eventType === 'press' ? 'onLongPress' : 'onPress';
      await render(
        <Pressable {...{ [getEventHandlerName(eventType)]: handler }}>
          <Text {...{ [textHandlerName]: jest.fn() }}>Trigger</Text>
        </Pressable>,
      );

      await fireEvent(screen.getByText('Trigger'), eventType, emptyEvent);

      // External fact: in React Native, a Text with a press handler claims the touch.
      expect(handler).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test.each([
    ['press', 'onLongPress'],
    ['longPress', 'onPress'],
  ] as const)(
    'does not call the parent handler when Pressable without one claims "%s" (legacy: calls it)',
    async (eventType, innerHandlerName) => {
      const handler = jest.fn();
      await render(
        <Pressable {...{ [getEventHandlerName(eventType)]: handler }}>
          <Pressable {...{ [innerHandlerName]: jest.fn() }}>
            <Text>Trigger</Text>
          </Pressable>
        </Pressable>,
      );

      await fireEvent(screen.getByText('Trigger'), eventType, emptyEvent);

      // External fact: in React Native, the inner Pressable claims the touch.
      expect(handler).toHaveBeenCalledTimes(isModern() ? 0 : 1);
    },
  );

  test('asks responders from the target to the root (legacy: asks only responders with a handler)', async () => {
    const calls: string[] = [];
    const onStartShouldSetResponder = (name: string) => () => {
      calls.push(name);
      return false;
    };
    await render(
      <View onStartShouldSetResponder={onStartShouldSetResponder('parent')}>
        <View testID="child" onStartShouldSetResponder={onStartShouldSetResponder('child')} />
      </View>,
    );

    await fireEvent.press(screen.getByTestId('child'));

    // External fact: React Native asks each element from the target to the root to become the
    // responder.
    expect(calls).toEqual(isModern() ? ['child', 'parent'] : []);
  });

  test.each([
    ['touchStart', 'onTouchStart'],
    ['touchMove', 'onTouchMove'],
    ['touchEnd', 'onTouchEnd'],
    ['touchCancel', 'onTouchCancel'],
  ])('fires %s on parent when child declines the responder', async (eventName, handlerName) => {
    const onTouch = jest.fn();
    await render(
      <View {...{ [handlerName]: onTouch }}>
        <View
          testID="child"
          onStartShouldSetResponder={() => false}
          onMoveShouldSetResponder={() => false}
        />
      </View>,
    );

    await fireEvent(screen.getByTestId('child'), eventName, emptyEvent);

    expect(onTouch).toHaveBeenCalledTimes(1);
  });

  test('fires touchStart on element that declines the responder', async () => {
    const onTouchStart = jest.fn();
    await render(
      <View testID="view" onTouchStart={onTouchStart} onStartShouldSetResponder={() => false} />,
    );

    await fireEvent(screen.getByTestId('view'), 'touchStart', emptyEvent);

    expect(onTouchStart).toHaveBeenCalledTimes(1);
  });

  test('throws for responderMove on PanResponder component (legacy: calls the handler)', async () => {
    const onDrag = jest.fn();
    function TestDraggableComponent({ onDrag }: { onDrag: () => void }) {
      const responderHandlers = PanResponder.create({
        onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: onDrag,
      }).panHandlers;
      return (
        <View {...responderHandlers}>
          <Text>Trigger</Text>
        </View>
      );
    }
    await render(<TestDraggableComponent onDrag={onDrag} />);
    const error = await getErrorMessage(
      fireEvent(screen.getByText('Trigger'), 'responderMove', {
        touchHistory: { mostRecentTimeStamp: '2', touchBank: [] },
      }),
    );
    // External fact: on a device, `onResponderMove` follows a granted touch and has the touch
    // history of the responder system.
    expect(error).toBe(
      isModern()
        ? `Unable to fire a "responderMove" event. React Native doesn't know "responderMove". For a native event of a third-party component, pass dispatch: "direct" or "bubbling" in the event object, matching its DirectEventHandler or BubblingEventHandler prop type. To call a handler prop directly, use UNSAFE_invokeHandler().`
        : undefined,
    );
    expect(onDrag).toHaveBeenCalledTimes(isModern() ? 0 : 1);
  });
});

test('fireEvent reads the event system on each call', async () => {
  const onLayout = jest.fn();
  await render(<View testID="view" onLayout={onLayout} />);

  configure({ eventSystem: 'legacy' });
  await fireEvent.layout(screen.getByTestId('view'));
  configure({ eventSystem: 'modern' });
  await fireEvent.layout(screen.getByTestId('view'));
  expect(onLayout.mock.calls[0][0]).not.toBeInstanceOf(SyntheticEvent);
  expect(onLayout.mock.calls[1][0]).toBeInstanceOf(SyntheticEvent);
});
