import * as React from 'react';
import { TextInput } from 'react-native';

import { userEvent } from '../..';
import { render, screen } from '../../..';
import { createEventLogger, getEventsNames } from '../../../test-utils/events';

beforeEach(() => {
  jest.useRealTimers();
});

interface ManagedTextInputProps {
  valueTransformer?: (text: string) => string;
  logEvent: (name: string) => (event: unknown) => void;
  initialValue?: string;
}

function ManagedTextInput({
  logEvent,
  valueTransformer,
  initialValue = '',
}: ManagedTextInputProps) {
  const [value, setValue] = React.useState(initialValue);

  const handleChangeText = (text: string) => {
    logEvent('changeText')(text);
    const newValue = valueTransformer?.(text) ?? text;
    setValue(newValue);
  };

  return (
    <TextInput
      testID="input"
      value={value}
      onChangeText={handleChangeText}
      onFocus={logEvent('focus')}
      onBlur={logEvent('blur')}
      onPressIn={logEvent('pressIn')}
      onPressOut={logEvent('pressOut')}
      onChange={logEvent('change')}
      onKeyPress={logEvent('keyPress')}
      onSelectionChange={logEvent('selectionChange')}
      onSubmitEditing={logEvent('submitEditing')}
      onEndEditing={logEvent('endEditing')}
      onContentSizeChange={logEvent('contentSizeChange')}
    />
  );
}

function QuantityInput() {
  const [savedValue, setSavedValue] = React.useState('5');
  const [draft, setDraft] = React.useState('');

  return (
    <TextInput
      testID="input"
      value={draft}
      onFocus={() => setDraft(savedValue)}
      onChangeText={setDraft}
      onBlur={() => {
        const newValue = draft || '5';
        setSavedValue(newValue);
        setDraft(newValue);
      }}
    />
  );
}

describe('type() for managed TextInput', () => {
  test('replaces the text loaded on focus without restoring the default on blur', async () => {
    await render(<QuantityInput />);
    const input = screen.getByTestId('input');
    await userEvent.type(input, '7', { selection: 'all' });
    expect(input).toHaveDisplayValue('7');
  });

  test('collapses the selection when the app changes the text during selection', async () => {
    function TextInputFormattedOnSelection() {
      const [value, setValue] = React.useState('1000');
      return (
        <TextInput
          testID="input"
          value={value}
          onChangeText={setValue}
          onSelectionChange={() => setValue((text) => text.replace('1000', '1,000'))}
        />
      );
    }

    await render(<TextInputFormattedOnSelection />);
    const input = screen.getByTestId('input');
    await userEvent.type(input, '7', { selection: 'all' });
    expect(input).toHaveDisplayValue('17,000');
  });

  test('selects the text that the app loads after focus', async () => {
    function TextInputLoadedAfterFocus() {
      const [value, setValue] = React.useState('');
      return (
        <TextInput
          testID="input"
          value={value}
          onChangeText={setValue}
          onFocus={() => {
            setTimeout(() => setValue('5'), 0);
          }}
        />
      );
    }

    await render(<TextInputLoadedAfterFocus />);
    const input = screen.getByTestId('input');
    await userEvent.type(input, '7', { selection: 'all' });
    expect(input).toHaveDisplayValue('7');
  });

  test.each(['real', 'fake'])(
    'keeps an update that the app makes during the key delay (%s timers)',
    async (timers) => {
      if (timers === 'fake') jest.useFakeTimers();

      function TextInputFormattedLater() {
        const [value, setValue] = React.useState('1000');
        return (
          <TextInput
            testID="input"
            value={value}
            onChangeText={setValue}
            onSelectionChange={() => {
              setTimeout(() => setValue((text) => text.replace('1000', '1,000')), 5);
            }}
          />
        );
      }

      await render(<TextInputFormattedLater />);
      const user = userEvent.setup({ delay: 10 });
      const input = screen.getByTestId('input');
      await user.type(input, '7', { selection: 'all' });
      expect(input).toHaveDisplayValue('17,000');
    },
  );

  test('adds text to an update that the app makes during the key delay', async () => {
    function TextInputLoadedLater() {
      const [value, setValue] = React.useState('');
      return (
        <TextInput
          testID="input"
          value={value}
          onChangeText={setValue}
          onFocus={() => {
            setTimeout(() => setValue('abc'), 15);
          }}
        />
      );
    }

    jest.useFakeTimers();
    await render(<TextInputLoadedLater />);
    const user = userEvent.setup({ delay: 10 });
    const input = screen.getByTestId('input');
    await user.type(input, 'X');
    expect(input).toHaveDisplayValue('abcX');
  });

  test('moves the cursor out of an emoji that the app puts around it', async () => {
    const { logEvent } = createEventLogger();
    const formatEmoji = (text: string) => text.replace('b', '😀');
    await render(
      <ManagedTextInput initialValue="ab" logEvent={logEvent} valueTransformer={formatEmoji} />,
    );
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'XY', { selection: { start: 1 } });
    expect(input).toHaveDisplayValue('aXY😀');
  });

  test('keeps typing at the cursor when the app formats the text', async () => {
    const { logEvent } = createEventLogger();
    const formatInUpperCase = (text: string) => text.toUpperCase();
    await render(
      <ManagedTextInput
        initialValue="abcd"
        logEvent={logEvent}
        valueTransformer={formatInUpperCase}
      />,
    );
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'xy', { selection: { start: 2 } });
    expect(input).toHaveDisplayValue('ABXYCD');
  });

  test('keeps the distance of the cursor from the end when the app rejects a key', async () => {
    const { logEvent } = createEventLogger();
    const removeDigits = (text: string) => text.replaceAll(/\d/g, '');
    await render(
      <ManagedTextInput initialValue="abcd" logEvent={logEvent} valueTransformer={removeDigits} />,
    );
    const input = screen.getByTestId('input');
    await userEvent.type(input, '1x', { selection: { start: 2 } });
    expect(input).toHaveDisplayValue('abxcd');
  });

  test('keeps the cursor inside the text when the app shortens it', async () => {
    const { logEvent } = createEventLogger();
    const keepLastThree = (text: string) => text.slice(-3);
    await render(
      <ManagedTextInput initialValue="abcd" logEvent={logEvent} valueTransformer={keepLastThree} />,
    );
    const input = screen.getByTestId('input');
    await userEvent.type(input, 'xy', { selection: { start: 0 } });
    expect(input).toHaveDisplayValue('bcd');
  });

  it('supports basic case', async () => {
    jest.spyOn(Date, 'now').mockImplementation(() => 100100100100);
    const { events, logEvent } = createEventLogger();
    await render(<ManagedTextInput logEvent={logEvent} />);

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'Wow');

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

    expect(events).toMatchSnapshot('input: "Wow"');
  });

  test('supports rejecting TextInput', async () => {
    jest.spyOn(Date, 'now').mockImplementation(() => 100100100100);
    const { events, logEvent } = createEventLogger();
    await render(
      <ManagedTextInput initialValue="XXX" logEvent={logEvent} valueTransformer={() => 'XXX'} />,
    );

    const user = userEvent.setup();
    await user.type(screen.getByTestId('input'), 'ABC');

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

    expect(events).toMatchSnapshot('input: "ABC", value: "XXX"');
  });

  it('skips blur and endEditing events when `skipBlur: true` in managed TextInput', async () => {
    const { events, logEvent } = createEventLogger();
    await render(<ManagedTextInput logEvent={logEvent} />);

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
  });
});
