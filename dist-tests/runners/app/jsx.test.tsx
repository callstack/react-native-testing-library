import * as React from 'react';

import { render, screen } from '../../..';
import { Badge } from './features/badge';

test('a `.js` file of the app can contain JSX', async () => {
  await render(<Badge label="New" />);
  expect(screen.getByText('New')).toBeOnTheScreen();
});
