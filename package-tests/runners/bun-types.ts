import { expect, jest } from 'bun:test';

import { userEvent } from '../..';
import { setupReactNativeTesting } from '../../bun';

const element: unknown = null;

expect(element).toBeOnTheScreen();
expect(element).not.toHaveTextContent('Hello', { exact: false });
// @ts-expect-error Not a matcher
expect(element).toBeUnknown();

setupReactNativeTesting();
setupReactNativeTesting({ jestSetupFiles: ['./jest-setup.js'], platform: 'android' });
// @ts-expect-error Not a platform
setupReactNativeTesting({ platform: 'web' });

userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
