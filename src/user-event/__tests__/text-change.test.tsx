import * as React from 'react';
import type { TextInputProps } from 'react-native';
import { TextInput, View } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { render, screen, userEvent } from '../..';
import type { SyntheticEvent } from '../../events/modern/event';
import { isModernEventSystem } from '../../test-utils/event-system';

const ViewWithChangeHandlers = View as React.ComponentType<
  React.PropsWithChildren<{
    onChange?: () => void;
    onChangeCapture?: (event: SyntheticEvent) => void;
  }>
>;

const actions = [
  { name: 'type()', text: 'a', run: (input: TestInstance) => userEvent.type(input, 'a') },
  { name: 'clear()', text: '', run: (input: TestInstance) => userEvent.clear(input) },
  { name: 'paste()', text: 'Hello', run: (input: TestInstance) => userEvent.paste(input, 'Hello') },
];

beforeEach(() => {
  jest.useRealTimers();
});

describe.each(actions)('$name', ({ text, run }) => {
  test('calls onChangeText after the input onChange, before ancestors onChange (legacy: does not bubble)', async () => {
    const calls: string[] = [];
    await render(
      <ViewWithChangeHandlers onChange={() => calls.push('parent.onChange')}>
        <TextInput
          testID="input"
          onChange={() => calls.push('input.onChange')}
          onChangeText={(newText) => calls.push(`input.onChangeText: "${newText}"`)}
        />
      </ViewWithChangeHandlers>,
    );

    await run(screen.getByTestId('input'));

    const inputCalls = ['input.onChange', `input.onChangeText: "${text}"`];
    expect(calls).toEqual(isModernEventSystem() ? [...inputCalls, 'parent.onChange'] : inputCalls);
  });

  test('does not call onChangeText when a capture handler stops propagation (legacy: calls it)', async () => {
    const onChange = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <ViewWithChangeHandlers onChangeCapture={(event) => event.stopPropagation()}>
        <TextInput testID="input" onChange={onChange} onChangeText={onChangeText} />
      </ViewWithChangeHandlers>,
    );

    await run(screen.getByTestId('input'));

    expect(onChange).toHaveBeenCalledTimes(isModernEventSystem() ? 0 : 1);
    expect(onChangeText).toHaveBeenCalledTimes(isModernEventSystem() ? 0 : 1);
  });

  test('calls no handler on an input hidden by display: none (legacy: calls them)', async () => {
    const onFocus = jest.fn();
    const onChangeText = jest.fn();
    await render(
      <View style={{ display: 'none' }}>
        <TextInput testID="input" onFocus={onFocus} onChangeText={onChangeText} />
      </View>,
    );

    await run(screen.getByTestId('input', { includeHiddenElements: true }));

    expect(onFocus).toHaveBeenCalledTimes(isModernEventSystem() ? 0 : 1);
    expect(onChangeText.mock.calls).toEqual(isModernEventSystem() ? [] : [[text]]);
  });

  test('calls onChangeText when the input onChange unmounts the input (legacy: does not call it)', async () => {
    const onChangeText = jest.fn();
    function OneTimeInput(props: TextInputProps) {
      const [isDone, setIsDone] = React.useState(false);
      return isDone ? null : <TextInput {...props} onChange={() => setIsDone(true)} />;
    }
    await render(<OneTimeInput testID="input" onChangeText={onChangeText} />);

    await run(screen.getByTestId('input'));

    expect(screen.queryByTestId('input')).toBeNull();
    expect(onChangeText.mock.calls).toEqual(isModernEventSystem() ? [[text]] : []);
  });

  test('renders the state updates of onChange and onChangeText in one batch (legacy: in two)', async () => {
    const renderedStates: string[] = [];
    function LoggingInput() {
      const [changedBy, setChangedBy] = React.useState('');
      renderedStates.push(changedBy);
      return (
        <TextInput
          testID="input"
          onChange={() => setChangedBy((previous) => `${previous}[onChange]`)}
          onChangeText={() => setChangedBy((previous) => `${previous}[onChangeText]`)}
        />
      );
    }
    await render(<LoggingInput />);

    await run(screen.getByTestId('input'));

    expect(renderedStates).toEqual(
      isModernEventSystem()
        ? ['', '[onChange][onChangeText]']
        : ['', '[onChange]', '[onChange][onChangeText]'],
    );
  });
});
