import * as React from 'react';
import { Text } from 'react-native';

import { render, screen } from '../../..';

test('`findBy*` waits in real time when only `Date` is fake', async () => {
  function Loader() {
    const [isLoaded, setIsLoaded] = React.useState(false);
    React.useEffect(() => {
      setTimeout(() => setIsLoaded(true), 100);
    }, []);
    return <Text>{isLoaded ? 'Loaded' : 'Loading'}</Text>;
  }

  vi.useFakeTimers({ toFake: ['Date'] });
  await render(<Loader />);

  expect(await screen.findByText('Loaded')).toBeOnTheScreen();
  vi.useRealTimers();
});
