import * as React from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import type { TestInstance } from 'test-renderer';

import { fireEvent, render, screen, userEvent } from '../..';
import { configure } from '../../config';
import { logger } from '../../helpers/logger';
import { isModernEventSystem } from '../../test-utils/event-system';

let warnSpy: jest.SpyInstance;

beforeEach(() => {
  configure({ eventDiagnostics: true });
  warnSpy = jest.spyOn(logger, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warnSpy.mockRestore();
});

test('warns when pressing a disabled element', async () => {
  await render(
    <Pressable onPress={jest.fn()} disabled={true}>
      <Text>Trigger</Text>
    </Pressable>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Trigger'));

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "press() interaction did not call any event handlers. Cannot interact with a disabled element.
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

test('warns when no element handles the press', async () => {
  await render(
    <View>
      <Text>Trigger</Text>
    </View>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Trigger'));

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "press() interaction did not call any event handlers. The element and its ancestors have no handlers for this interaction.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <Text>
        Trigger
      </Text>"
  `);
});

test('calls onPress on long press without onLongPress (legacy: warns, as long press does not dispatch press)', async () => {
  const onPress = jest.fn();
  // @ts-expect-error Host View does not declare `onPress`.
  await render(<View testID="view" onPress={onPress} />);
  const user = userEvent.setup();

  await user.longPress(screen.getByTestId('view'));

  expect(onPress).toHaveBeenCalledTimes(isModernEventSystem() ? 1 : 0);
  expect(warnSpy).toHaveBeenCalledTimes(isModernEventSystem() ? 0 : 1);
  if (isModernEventSystem()) return;

  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "longPress() interaction did not call any event handlers. The element has no handler for the "pressIn", "longPress" or "pressOut" events.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <View
        testID="view"
      />"
  `);
});

test('warns when pulling to refresh without an onRefresh handler', async () => {
  await render(<ScrollView testID="view" />);
  const user = userEvent.setup();

  await user.pullToRefresh(screen.getByTestId('view'));

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "pullToRefresh() interaction did not call any event handlers. The element has no handler for the "refresh" event.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <RCTScrollView
        testID="view"
      >
        <View />
      </RCTScrollView>"
  `);
});

test('warns when triggering an accessibility action without a handler', async () => {
  await render(<View testID="view" accessibilityActions={[{ name: 'activate' }]} />);
  const user = userEvent.setup();

  await user.accessibilityAction(screen.getByTestId('view'), 'activate');

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "accessibilityAction() interaction did not call any event handlers. The element has no handler for the "accessibilityAction" event.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <View
        testID="view"
      />"
  `);
});

test('warns when interacting with an unmounted element', async () => {
  await render(
    <View>
      <Pressable testID="button" onPress={jest.fn()} />
      <TextInput testID="input" />
    </View>,
  );
  const button = screen.getByTestId('button');
  const input = screen.getByTestId('input');
  await screen.rerender(<View />);
  const user = userEvent.setup();

  await user.press(button);
  await user.type(input, 'Hello');

  expect(warnSpy).toHaveBeenCalledTimes(2);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "press() interaction did not call any event handlers. The element is unmounted. Query the element again after the update that removed it.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <View
        accessible={true}
        testID="button"
      />"
  `);
  expect(warnSpy.mock.calls[1][0]).toMatchInlineSnapshot(`
    "type() interaction did not call any event handlers. The element is unmounted. Query the element again after the update that removed it.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <TextInput
        testID="input"
      />"
  `);
});

test('does not warn when pullToRefresh() calls onRefresh of an unmounted element', async () => {
  const onRefresh = jest.fn();
  await render(
    <View>
      <ScrollView
        testID="scroll"
        refreshControl={<RefreshControl refreshing={false} onRefresh={onRefresh} />}
      />
    </View>,
  );
  const scrollView = screen.getByTestId('scroll');
  await screen.rerender(<View />);
  const user = userEvent.setup();

  await user.pullToRefresh(scrollView);

  expect(onRefresh).toHaveBeenCalledTimes(1);
  expect(warnSpy).not.toHaveBeenCalled();
});

test.each([true, false])(
  'does not throw after the whole tree is unmounted with eventDiagnostics: %s',
  async (eventDiagnostics) => {
    configure({ eventDiagnostics });
    const onPress = jest.fn();
    await render(
      <View>
        <View testID="view" />
        <TextInput testID="input" editable={false} />
        <Pressable testID="button" onPress={onPress} />
      </View>,
    );
    const button = screen.getByTestId('button');
    const view = screen.getByTestId('view');
    const input = screen.getByTestId('input');
    await screen.unmount();
    const user = userEvent.setup();

    await user.press(view);
    await user.type(input, 'Hello');
    await user.press(button);
    await fireEvent.press(button);

    expect(onPress).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(eventDiagnostics ? 4 : 0);
  },
);

test('does not warn when a handler unmounts the element', async () => {
  function Button() {
    const [isShown, setIsShown] = React.useState(true);
    return isShown ? <Pressable testID="button" onPress={() => setIsShown(false)} /> : null;
  }
  await render(<Button />);
  const user = userEvent.setup();

  await user.press(screen.getByTestId('button'));

  expect(screen.queryByTestId('button')).not.toBeOnTheScreen();
  expect(warnSpy).not.toHaveBeenCalled();
});

test('does not warn when at least one event calls a handler (press with only onPressIn)', async () => {
  const onPressIn = jest.fn();
  // @ts-expect-error Host View does not declare `onPressIn`.
  await render(<View testID="view" onPressIn={onPressIn} />);
  const user = userEvent.setup();

  await user.press(screen.getByTestId('view'));

  expect(onPressIn).toHaveBeenCalledTimes(1);
  expect(warnSpy).not.toHaveBeenCalled();
});

test('does not warn when the interaction updates native state (uncontrolled TextInput)', async () => {
  await render(<TextInput testID="input" />);
  const user = userEvent.setup();

  await user.type(screen.getByTestId('input'), 'Hello');
  await user.clear(screen.getByTestId('input'));
  await user.paste(screen.getByTestId('input'), 'World');

  expect(warnSpy).not.toHaveBeenCalled();
});

test('warns when typing into a non-editable TextInput', async () => {
  await render(<TextInput testID="input" editable={false} onChangeText={jest.fn()} />);
  const user = userEvent.setup();

  await user.type(screen.getByTestId('input'), 'Hello');

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "type() interaction did not call any event handlers. Cannot interact with a non-editable TextInput.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <TextInput
        editable={false}
        testID="input"
      />"
  `);
});

test('warns when clearing or pasting into a non-editable TextInput', async () => {
  await render(<TextInput testID="input" editable={false} onChangeText={jest.fn()} />);
  const user = userEvent.setup();

  await user.clear(screen.getByTestId('input'));
  await user.paste(screen.getByTestId('input'), 'Hello');

  expect(warnSpy).toHaveBeenCalledTimes(2);
  expect(warnSpy.mock.calls[0][0]).toMatch(
    /^clear\(\) interaction did not call any event handlers\. Cannot interact with a non-editable TextInput\./,
  );
  expect(warnSpy.mock.calls[1][0]).toMatch(
    /^paste\(\) interaction did not call any event handlers\. Cannot interact with a non-editable TextInput\./,
  );
});

test('does not warn when pressing a non-editable TextInput (legacy: warns it is non-editable)', async () => {
  const onPressIn = jest.fn();
  await render(<TextInput testID="input" editable={false} onPressIn={onPressIn} />);
  const user = userEvent.setup();

  await user.press(screen.getByTestId('input'));

  // External fact: on iOS, `editable={false}` only stops TextInput from focusing.
  const isModern = isModernEventSystem();
  expect(onPressIn).toHaveBeenCalledTimes(isModern ? 1 : 0);
  expect(warnSpy).toHaveBeenCalledTimes(isModern ? 0 : 1);
  if (isModern) return;
  expect(warnSpy.mock.calls[0][0]).toMatch(
    /^press\(\) interaction did not call any event handlers\. Cannot interact with a non-editable TextInput\./,
  );
});

test('warns when pressing a TextInput without handlers inside a Pressable (legacy: calls onPress of the Pressable)', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <TextInput testID="input" />
    </Pressable>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByTestId('input'));

  // External fact: in React Native, the TextInput claims the touch, so the warning names it.
  const isModern = isModernEventSystem();
  expect(onPress).toHaveBeenCalledTimes(isModern ? 0 : 1);
  expect(warnSpy).toHaveBeenCalledTimes(isModern ? 1 : 0);
  if (!isModern) return;
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "press() interaction did not call any event handlers. The element has no handler for the "pressIn", "pressOut" or "press" events.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <TextInput
        testID="input"
      />"
  `);
});

test('warns when pressing a non-editable TextInput without handlers inside a Pressable (legacy: calls onPress of the Pressable)', async () => {
  const onPress = jest.fn();
  await render(
    <Pressable onPress={onPress}>
      <TextInput testID="input" editable={false} />
    </Pressable>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByTestId('input'));

  // External fact: on iOS, a non-editable TextInput claims the touch too.
  const isModern = isModernEventSystem();
  expect(onPress).toHaveBeenCalledTimes(isModern ? 0 : 1);
  expect(warnSpy).toHaveBeenCalledTimes(isModern ? 1 : 0);
  if (!isModern) return;
  expect(warnSpy.mock.calls[0][0]).toMatch(
    /^press\(\) interaction did not call any event handlers\. The element has no handler for the "pressIn", "pressOut" or "press" events\./,
  );
});

test('warns when typing into a TextInput blocked by pointerEvents="none"', async () => {
  await render(
    <View testID="overlay" pointerEvents="none">
      <TextInput testID="input" onChangeText={jest.fn()} />
    </View>,
  );
  const user = userEvent.setup();

  await user.type(screen.getByTestId('input'), 'Hello');

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "type() interaction did not call any event handlers. The element is blocked by pointerEvents.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <TextInput
        testID="input"
      />

    Blocked by:

      <View
        pointerEvents="none"
        testID="overlay"
      />"
  `);
});

test('warns when the press is blocked by pointerEvents="none"', async () => {
  await render(
    <View testID="overlay" pointerEvents="none">
      <Pressable onPress={jest.fn()}>
        <Text>Trigger</Text>
      </Pressable>
    </View>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Trigger'));

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
    "press() interaction did not call any event handlers. The element is blocked by pointerEvents.
    If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

      <View
        accessible={true}
      >
        <Text>
          Trigger
        </Text>
      </View>

    Blocked by:

      <View
        pointerEvents="none"
        testID="overlay"
      />"
  `);
});

test('warns when the press is blocked by pointerEvents on several elements', async () => {
  await render(
    <View pointerEvents="none">
      <Pressable onPress={jest.fn()}>
        <Pressable onPress={jest.fn()}>
          <Text>Trigger</Text>
        </Pressable>
      </Pressable>
    </View>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Trigger'));

  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0][0]).toMatch(
    /^press\(\) interaction did not call any event handlers\. The elements are blocked by pointerEvents\./,
  );
});

test('reports pointerEvents rather than disabled when both block the interaction', async () => {
  await render(
    <View testID="overlay" pointerEvents="none">
      <Pressable onPress={jest.fn()} disabled={true}>
        <Text>Trigger</Text>
      </Pressable>
      <TextInput testID="input" editable={false} onChangeText={jest.fn()} />
    </View>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Trigger'));
  await user.type(screen.getByTestId('input'), 'Hello');

  expect(warnSpy).toHaveBeenCalledTimes(2);
  expect(warnSpy.mock.calls[0][0]).toMatch(
    /^press\(\) interaction did not call any event handlers\. The element is blocked by pointerEvents\./,
  );
  expect(warnSpy.mock.calls[1][0]).toMatch(
    /^type\(\) interaction did not call any event handlers\. The element is blocked by pointerEvents\./,
  );
});

test('does not warn when the responder declines the touch', async () => {
  const onResponderGrant = jest.fn();
  await render(
    <View
      testID="view"
      onStartShouldSetResponder={() => false}
      onResponderGrant={onResponderGrant}
    />,
  );
  const user = userEvent.setup();

  await user.press(screen.getByTestId('view'));

  expect(onResponderGrant).not.toHaveBeenCalled();
  expect(warnSpy).not.toHaveBeenCalled();
});

test('does not warn when scrolling a ScrollView without scroll handlers, as it updates native state', async () => {
  await render(<ScrollView testID="view" />);
  const user = userEvent.setup();

  await user.scrollTo(screen.getByTestId('view'), { y: 100 });

  expect(warnSpy).not.toHaveBeenCalled();
});

test('does not warn when eventDiagnostics is turned off', async () => {
  configure({ eventDiagnostics: false });
  await render(
    <View>
      <Pressable onPress={jest.fn()} disabled={true}>
        <Text>Disabled</Text>
      </Pressable>
      <Text>No handler</Text>
    </View>,
  );
  const user = userEvent.setup();

  await user.press(screen.getByText('Disabled'));
  await user.press(screen.getByText('No handler'));

  expect(warnSpy).not.toHaveBeenCalled();
});

describe('modern event system', () => {
  beforeEach(() => {
    configure({ eventSystem: 'modern' });
  });

  test.each(['press', 'longPress'] as const)(
    'warns when display: none hides the element on %s',
    async (method) => {
      const onPress = jest.fn();
      const onLongPress = jest.fn();
      await render(
        <View testID="hidden" style={{ display: 'none' }}>
          <Pressable onPress={onPress} onLongPress={onLongPress}>
            <Text>Trigger</Text>
          </Pressable>
        </View>,
      );
      const user = userEvent.setup();

      await user[method](screen.getByText('Trigger', { includeHiddenElements: true }));

      expect(onPress).not.toHaveBeenCalled();
      expect(onLongPress).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain(
        `${method}() interaction did not call any event handlers. The element is hidden by display: none.`,
      );
    },
  );

  test.each([
    { method: 'type', run: (input: TestInstance) => userEvent.type(input, 'a') },
    { method: 'clear', run: (input: TestInstance) => userEvent.clear(input) },
    { method: 'paste', run: (input: TestInstance) => userEvent.paste(input, 'a') },
  ])('warns when display: none hides the TextInput on $method', async ({ method, run }) => {
    const onPressIn = jest.fn();
    await render(
      <View style={{ display: 'none' }}>
        <TextInput testID="input" defaultValue="Hello" onPressIn={onPressIn} />
      </View>,
    );
    const input = screen.getByTestId('input', { includeHiddenElements: true });

    await run(input);

    expect(onPressIn).not.toHaveBeenCalled();
    expect(input).toHaveDisplayValue('Hello');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain(
      `${method}() interaction did not call any event handlers. The element is hidden by display: none.`,
    );
  });

  test('warns when display: none hides the pressed element', async () => {
    await render(
      <View testID="hidden" style={{ display: 'none' }}>
        <Pressable onPress={jest.fn()}>
          <Text>Trigger</Text>
        </Pressable>
      </View>,
    );
    const user = userEvent.setup();

    await user.press(screen.getByText('Trigger', { includeHiddenElements: true }));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "press() interaction did not call any event handlers. The element is hidden by display: none.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <Text>
          Trigger
        </Text>

      Hidden by:

        <View
          style={
            {
              "display": "none",
            }
          }
          testID="hidden"
        />"
    `);
  });

  test('warns when pointerEvents="none" blocks an element without handlers', async () => {
    await render(
      <View testID="overlay" pointerEvents="none">
        <Text>Trigger</Text>
      </View>,
    );
    const user = userEvent.setup();

    await user.longPress(screen.getByText('Trigger'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "longPress() interaction did not call any event handlers. The element is blocked by pointerEvents.
      If this is intentional, you can disable this warning via \`configure({ eventDiagnostics: false })\`.

        <Text>
          Trigger
        </Text>

      Blocked by:

        <View
          pointerEvents="none"
          testID="overlay"
        />"
    `);
  });

  test.each(['press', 'longPress'] as const)(
    'warns when an ancestor captures the touch of %s()',
    async (method) => {
      await render(
        <View testID="wrapper" onStartShouldSetResponderCapture={() => true}>
          <Pressable onPress={jest.fn()}>
            <Text>Trigger</Text>
          </Pressable>
        </View>,
      );
      const user = userEvent.setup();

      await user[method](screen.getByText('Trigger'));

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0][0]).toContain(
        `${method}() interaction did not call any event handlers. An ancestor captured the touch with "onStartShouldSetResponderCapture".`,
      );
      expect(warnSpy.mock.calls[0][0]).toContain('Captured by:');
    },
  );

  test('does not warn when a responder without Pressability has a responder handler', async () => {
    const onResponderRelease = jest.fn();
    await render(
      <View
        testID="view"
        onStartShouldSetResponder={() => true}
        onResponderRelease={onResponderRelease}
      />,
    );
    const user = userEvent.setup();

    await user.press(screen.getByTestId('view'));

    expect(onResponderRelease).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('warns when a responder without Pressability has no responder handlers', async () => {
    await render(<View testID="view" onStartShouldSetResponder={() => true} />);
    const user = userEvent.setup();

    await user.press(screen.getByTestId('view'));

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0][0]).toContain(
      'press() interaction did not call any event handlers. The element has no handler for the "responderGrant", "responderStart", "responderEnd" or "responderRelease" events.',
    );
  });
});
