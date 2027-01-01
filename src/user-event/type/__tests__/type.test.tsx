import * as React from 'react';
import type { TextInputProps } from 'react-native';
import { TextInput, View } from 'react-native';

import { userEvent } from '../..';
import { render, screen } from '../../..';
import { SyntheticEvent } from '../../../events/modern/event';
import { isModernEventSystem } from '../../../test-utils/event-system';
import {
  createEventLogger,
  getEventsNames,
  getTouchEventPayloads,
  lastEventPayload,
} from '../../../test-utils/events';

beforeEach(() => {
  jest.useRealTimers();
});

async function renderTextInputWithToolkit(props: TextInputProps = {}) {
  const { events, logEvent } = createEventLogger();

  await render(
    <TextInput
      testID="input"
      onFocus={logEvent('focus')}
      onBlur={logEvent('blur')}
      onPressIn={logEvent('pressIn')}
      onPressOut={logEvent('pressOut')}
      onChange={logEvent('change')}
      onChangeText={logEvent('changeText')}
      onKeyPress={logEvent('keyPress')}
      onSelectionChange={logEvent('selectionChange')}
      onSubmitEditing={logEvent('submitEditing')}
      onEndEditing={logEvent('endEditing')}
      onContentSizeChange={logEvent('contentSizeChange')}
      {...props}
    />,
  );

  return {
    events,
  };
}

describe('type()', () => {
  test('supports basic case', async () => {
    jest.spyOn(Date, 'now').mockImplementation(() => 100100100100);
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'abc');

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);

    expect(events).toMatchSnapshot('input: "abc"');
  });

  test('includes caret selection in the change event nativeEvent', async () => {
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'Hello');

    const changeEvents = events.filter((event) => event.name === 'change');
    const lastChangeEvent = changeEvents[changeEvents.length - 1];

    expect(lastChangeEvent.payload).toHaveProperty('nativeEvent.selection', {
      start: 'Hello'.length,
      end: 'Hello'.length,
    });
  });

  // External fact: React Native reports the caret in `nativeEvent.selection` on all platforms since
  // 0.85. Older React Native types do not declare it.
  type EventWithSelection = {
    selection: { start: number; end: number };
  };

  it('drives input-mask components that read the caret from change event (regression)', async () => {
    const onChange = jest.fn();

    function MaskedInput() {
      const [value, setValue] = React.useState('');
      return (
        <TextInput
          testID="masked-input"
          value={value}
          onChange={(event) => {
            const { selection, text } = event.nativeEvent as typeof event.nativeEvent &
              EventWithSelection;
            onChange(selection);
            setValue(text.slice(0, selection.end));
          }}
        />
      );
    }

    await render(<MaskedInput />);

    const user = userEvent.setup();
    await user.type(screen.getByTestId('masked-input'), 'abc');

    expect(onChange).toHaveBeenLastCalledWith({ start: 3, end: 3 });
    expect(screen.getByTestId('masked-input').props.value).toBe('abc');
  });

  test.each(['modern', 'legacy'])('works with %s fake timers', async (type) => {
    jest.useFakeTimers({ legacyFakeTimers: type === 'legacy' });
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'abc');

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);
  });

  test('supports defaultValue prop', async () => {
    const { events } = await renderTextInputWithToolkit({
      defaultValue: 'xxx',
    });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'ab');

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);

    expect(events).toMatchSnapshot('input: "ab", defaultValue: "xxx"');
  });

  test('does respect editable prop', async () => {
    const { events } = await renderTextInputWithToolkit({
      editable: false,
    });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'ab');

    expect(getEventsNames(events)).toEqual([]);
  });

  test('does respect readOnly prop', async () => {
    const { events } = await renderTextInputWithToolkit({
      readOnly: true,
    });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'ab');

    expect(getEventsNames(events)).toEqual([]);
  });

  test('supports backspace', async () => {
    const { events } = await renderTextInputWithToolkit({
      defaultValue: 'xxx',
    });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), '{Backspace}a');

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);

    expect(events).toMatchSnapshot('input: "{Backspace}a", defaultValue: "xxx"');
  });

  test('supports multiline', async () => {
    const { events } = await renderTextInputWithToolkit({
      multiline: true,
    });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), '{Enter}\n');

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'contentSizeChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'contentSizeChange',
      'endEditing',
      'blur',
    ]);

    expect(events).toMatchSnapshot('input: "{Enter}\\n", multiline: true');
  });

  test('skips press events when `skipPress: true`', async () => {
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'a', {
      skipPress: true,
    });

    const eventNames = getEventsNames(events);
    expect(eventNames).not.toContainEqual('pressIn');
    expect(eventNames).not.toContainEqual('pressOut');
    expect(eventNames).toEqual([
      'focus',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);

    expect(lastEventPayload(events, 'endEditing')).toMatchObject({
      nativeEvent: { text: 'a', target: 0 },
    });
  });

  test('triggers submit event with `submitEditing: true`', async () => {
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'a', {
      submitEditing: true,
    });

    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'submitEditing',
      'endEditing',
      'blur',
    ]);

    expect(lastEventPayload(events, 'submitEditing')).toMatchObject({
      nativeEvent: { text: 'a', target: 0 },
      // External fact: like in the DOM, a modern event has no `currentTarget` after the dispatch
      currentTarget: isModernEventSystem() ? null : {},
      target: {},
    });
  });

  test('works when not all events have handlers', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <TextInput
        testID="input"
        onChangeText={logEvent('changeText')}
        onEndEditing={logEvent('endEditing')}
      />,
    );

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'abc');

    expect(getEventsNames(events)).toEqual([
      'changeText',
      'changeText',
      'changeText',
      'endEditing',
    ]);

    expect(events).toMatchSnapshot('input: "abc"');
  });

  test('does NOT work on View', async () => {
    await render(<View testID="input" />);

    const user = userEvent.setup();
    await expect(
      user.type(screen.getByTestId('input'), 'abc'),
    ).rejects.toThrowErrorMatchingInlineSnapshot(
      `"type() works only with host "TextInput" instances. Passed instance has type "View"."`,
    );
  });

  const ViewWithTextInputHandlers = View as React.ComponentType<
    TextInputProps & { onTextInput?: (event: unknown) => void }
  >;

  test('bubbles up only native bubbling events (legacy: bubbles none)', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <ViewWithTextInputHandlers
        onChangeText={logEvent('changeText')}
        onChange={logEvent('change')}
        onKeyPress={logEvent('keyPress')}
        onTextInput={logEvent('textInput')}
        onFocus={logEvent('focus')}
        onBlur={logEvent('blur')}
        onEndEditing={logEvent('endEditing')}
        onPressIn={logEvent('pressIn')}
        onPressOut={logEvent('pressOut')}
      >
        <TextInput testID="input" />
      </ViewWithTextInputHandlers>,
    );

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'abc');
    // External fact: React Native bubbles these events to the parent.
    const modernEvents = [
      'focus',
      'keyPress',
      'change',
      'keyPress',
      'change',
      'keyPress',
      'change',
      'endEditing',
      'blur',
    ];
    expect(getEventsNames(events)).toEqual(isModernEventSystem() ? modernEvents : []);
  });

  test('supports direct access', async () => {
    const { events, logEvent } = createEventLogger();
    await render(
      <TextInput
        testID="input"
        onChangeText={logEvent('changeText')}
        onFocus={logEvent('focus')}
        onBlur={logEvent('blur')}
      />,
    );

    await userEvent.type(screen.getByTestId('input'), 'abc');

    expect(getEventsNames(events)).toEqual([
      'focus',
      'changeText',
      'changeText',
      'changeText',
      'blur',
    ]);
  });

  // Ref: https://github.com/callstack/react-native-testing-library/issues/1588
  it('can call "persist()" on "onKeyPress" event handler', async () => {
    const handleKeyPress = jest.fn();
    await render(
      <TextInput
        testID="input"
        onKeyPress={(e) => {
          e.persist();
          handleKeyPress();
        }}
      />,
    );

    await userEvent.type(screen.getByTestId('input'), 'abc');
    expect(handleKeyPress).toHaveBeenCalledTimes(3);
  });

  test('delivers a supplementary character in a single change', async () => {
    const onChangeText = jest.fn();
    await renderTextInputWithToolkit({ onChangeText });
    await userEvent.type(screen.getByTestId('input'), '😀');
    expect(onChangeText.mock.calls).toEqual([['😀']]);
  });

  test('rejects the whole character if only one UTF-16 unit fits', async () => {
    await renderTextInputWithToolkit({ maxLength: 2 });
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'a😀');
    expect(input).toHaveDisplayValue('a');
  });

  test('deletes both halves of a surrogate pair with one Backspace', async () => {
    await renderTextInputWithToolkit({ defaultValue: 'a😀' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, '{Backspace}');
    expect(input).toHaveDisplayValue('a');
  });

  test.each(['❤️', '👍🏽', '🇵🇱', '👨‍👩‍👧', '1️⃣'])(
    'types and deletes %s as one character',
    async (emoji) => {
      const onKeyPress = jest.fn();
      const onChangeText = jest.fn();
      await renderTextInputWithToolkit({ defaultValue: 'a', onKeyPress, onChangeText });

      await userEvent.type(screen.getByTestId('input'), `${emoji}{Backspace}`);

      expect(onKeyPress.mock.calls.map(([event]) => event.nativeEvent.key)).toEqual([
        emoji,
        'Backspace',
      ]);
      expect(onChangeText.mock.calls).toEqual([[`a${emoji}`], ['a']]);
    },
  );

  test('rejects a whole emoji sequence if only a part of it fits', async () => {
    await renderTextInputWithToolkit({ maxLength: 3 });
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'a👍🏽');
    expect(input).toHaveDisplayValue('a');
  });

  test('deletes only the last flag of adjacent flags', async () => {
    await renderTextInputWithToolkit({ defaultValue: '🇵🇱🇺🇸' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, '{Backspace}');
    expect(input).toHaveDisplayValue('🇵🇱');
  });

  test('deletes only the last mark of a Thai syllable', async () => {
    await renderTextInputWithToolkit({ defaultValue: '\u0E17\u0E35\u0E48' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, '{Backspace}');
    expect(input).toHaveDisplayValue('\u0E17\u0E35');
  });

  test('respects the "maxLength" prop', async () => {
    const { events } = await renderTextInputWithToolkit({ maxLength: 2 });

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'abcd');

    const eventsForAcceptedKey = ['keyPress', 'change', 'changeText', 'selectionChange'];
    const eventsForRejectedKey = ['keyPress'];
    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      ...eventsForAcceptedKey,
      ...eventsForAcceptedKey,
      ...eventsForRejectedKey,
      ...eventsForRejectedKey,
      'endEditing',
      'blur',
    ]);

    expect(lastEventPayload(events, 'changeText')).toBe('ab');
    expect(lastEventPayload(events, 'endEditing')).toMatchObject({
      nativeEvent: {
        target: 0,
        text: 'ab',
      },
    });
  });

  test('unmanaged text inputs preserve their native state', async () => {
    await render(<TextInput testID="input" />);

    const user = userEvent.setup();
    const input = screen.getByTestId('input');
    expect(input).toHaveDisplayValue('');

    await user.type(input, 'Hello');
    expect(input).toHaveDisplayValue('Hello');

    await user.type(input, ' World');
    expect(input).toHaveDisplayValue('Hello World');
  });

  test.each([
    { selection: 'all', keys: '7', expected: '7' },
    { selection: 'all', keys: '{Backspace}', expected: '' },
    { selection: 'all', keys: '{Backspace}7', expected: '7' },
    { selection: { start: 1, end: 3 }, keys: 'XY', expected: 'aXYd' },
    { selection: { start: 1, end: 3 }, keys: '{Backspace}', expected: 'ad' },
    { selection: { start: 1, end: 3 }, keys: '{Enter}', expected: 'a\nd' },
    { selection: { start: 2 }, keys: 'XY', expected: 'abXYcd' },
    { selection: { start: 2 }, keys: '{Backspace}', expected: 'acd' },
    { selection: { start: 0 }, keys: '{Backspace}X', expected: 'Xabcd' },
    { selection: { start: 2, end: Infinity }, keys: 'X', expected: 'abX' },
    { selection: { start: 9 }, keys: 'X', expected: 'abcdX' },
    { selection: { start: -1 }, keys: 'X', expected: 'Xabcd' },
    { selection: { start: 3, end: 1 }, keys: 'X', expected: 'abcXd' },
  ] as const)('types $keys at selection $selection', async ({ selection, keys, expected }) => {
    await renderTextInputWithToolkit({ defaultValue: 'abcd' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, keys, { selection });
    expect(input).toHaveDisplayValue(expected);
  });

  test('emits the selected range, then the cursor position after each key', async () => {
    const onChange = jest.fn();
    const onSelectionChange = jest.fn();
    await renderTextInputWithToolkit({
      defaultValue: 'abcd',
      onChange: (event) => onChange(event.nativeEvent),
      onSelectionChange: (event) => onSelectionChange(event.nativeEvent.selection),
    });

    await userEvent.type(screen.getByTestId('input'), 'XY', { selection: { start: 1, end: 3 } });

    expect(onSelectionChange.mock.calls).toEqual([
      [{ start: 1, end: 3 }],
      [{ start: 2, end: 2 }],
      [{ start: 3, end: 3 }],
    ]);
    expect(onChange.mock.calls).toEqual([
      [expect.objectContaining({ text: 'aXd', selection: { start: 2, end: 2 } })],
      [expect.objectContaining({ text: 'aXYd', selection: { start: 3, end: 3 } })],
    ]);
  });

  test('selects text after focus and before the first key', async () => {
    const { events } = await renderTextInputWithToolkit({ defaultValue: 'abcd' });
    await userEvent.type(screen.getByTestId('input'), 'X', { selection: 'all' });
    expect(getEventsNames(events)).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'selectionChange',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
      'endEditing',
      'blur',
    ]);
  });

  test.each([
    { selection: { start: 3 }, expected: 'aX👍🏽b' },
    { selection: { start: 0, end: 2 }, expected: 'Xb' },
    { selection: { start: 3, end: 6 }, expected: 'aX' },
  ])('does not split an emoji at selection $selection', async ({ selection, expected }) => {
    await renderTextInputWithToolkit({ defaultValue: 'a👍🏽b' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'X', { selection });
    expect(input).toHaveDisplayValue(expected);
  });

  test('types into a TextInput with a number as its value', async () => {
    const onChangeText = jest.fn();
    // @ts-expect-error: JavaScript apps can pass a number
    await renderTextInputWithToolkit({ value: 5, onChangeText });
    await userEvent.type(screen.getByTestId('input'), '1');
    expect(onChangeText).toHaveBeenCalledWith('51');
  });

  test('replaces selected text at "maxLength"', async () => {
    const { events } = await renderTextInputWithToolkit({ defaultValue: 'abcd', maxLength: 4 });
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'XYZ', { selection: { start: 1, end: 3 } });
    expect(input).toHaveDisplayValue('aXYd');
    expect(events.filter((event) => event.name === 'keyPress')).toHaveLength(3);
  });

  test('emits only keyPress for Backspace at the start of the text', async () => {
    const { events } = await renderTextInputWithToolkit({ defaultValue: 'abcd' });
    await userEvent.type(screen.getByTestId('input'), '{Backspace}', {
      selection: { start: 0 },
      skipPress: true,
    });
    expect(getEventsNames(events)).toEqual([
      'focus',
      'selectionChange',
      'keyPress',
      'endEditing',
      'blur',
    ]);
  });

  test('deletes a whole emoji before the cursor', async () => {
    await renderTextInputWithToolkit({ defaultValue: 'a👍🏽b' });
    const input = screen.getByTestId('input');
    await userEvent.type(input, '{Backspace}', { selection: { start: 'a👍🏽'.length } });
    expect(input).toHaveDisplayValue('ab');
  });

  test('skips blur and endEditing events when `skipBlur: true`', async () => {
    const { events } = await renderTextInputWithToolkit();

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'a', {
      skipBlur: true,
    });

    const eventNames = getEventsNames(events);

    expect(eventNames).not.toContain('endEditing');
    expect(eventNames).not.toContain('blur');

    expect(eventNames).toEqual([
      'pressIn',
      'focus',
      'pressOut',
      'keyPress',
      'change',
      'changeText',
      'selectionChange',
    ]);

    expect(lastEventPayload(events, 'selectionChange')).toMatchObject({
      nativeEvent: { selection: { start: 1, end: 1 } },
    });
  });

  test('passes a SyntheticEvent with the touch to onPressIn and onPressOut (legacy: a stub event)', async () => {
    const { events, logEvent } = createEventLogger();
    const currentTargets: unknown[] = [];
    const logPressEvent = (name: string) => (event: { currentTarget: unknown }) => {
      currentTargets.push(event.currentTarget);
      logEvent(name)(event);
    };

    await render(
      <TextInput
        testID="input"
        onPressIn={logPressEvent('pressIn')}
        onPressOut={logPressEvent('pressOut')}
      />,
    );

    const input = screen.getByTestId('input');
    await userEvent.type(input, 'a');
    const [pressInEvent, pressOutEvent] = getTouchEventPayloads(events);
    expect(pressInEvent instanceof SyntheticEvent).toBe(isModernEventSystem());
    expect(pressOutEvent instanceof SyntheticEvent).toBe(isModernEventSystem());
    if (!isModernEventSystem()) return;

    const touch = expect.objectContaining({ pageX: 0, pageY: 0 });
    expect(pressInEvent).toMatchObject({
      type: 'responderGrant',
      nativeEvent: { changedTouches: [touch], touches: [touch] },
    });
    expect(pressOutEvent).toMatchObject({
      type: 'responderRelease',
      nativeEvent: { changedTouches: [touch], touches: [] },
    });
    expect(currentTargets.map((target) => target === input)).toEqual([true, true]);
  });
});
