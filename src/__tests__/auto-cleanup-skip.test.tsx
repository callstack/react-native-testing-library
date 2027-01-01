import '../../dont-cleanup-after-each';

import * as React from 'react';
import { View } from 'react-native';

import { render } from '..';

afterAll(() => {
  delete process.env.RNTL_SKIP_AUTO_CLEANUP;
});

let isMounted = false;

class Test extends React.Component<{ onUnmount?(): void }> {
  componentDidMount() {
    isMounted = true;
  }

  componentWillUnmount() {
    isMounted = false;
    if (this.props.onUnmount) {
      this.props.onUnmount();
    }
  }
  render() {
    return <View />;
  }
}

test('component is mounted, but not umounted before test ends', async () => {
  const fn = jest.fn();
  await render(<Test onUnmount={fn} />);
  expect(fn).not.toHaveBeenCalled();
});

test('component is NOT automatically umounted after first test ends', () => {
  expect(isMounted).toEqual(true);
});
