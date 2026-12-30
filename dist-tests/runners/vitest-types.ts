import { expect, vi } from 'vitest';

import { userEvent } from '../..';
import { reactNativeTesting } from '../../vitest';

const element: unknown = null;

expect(element).toBeOnTheScreen();
expect(element).not.toHaveTextContent('Hello', { exact: false });
void expect(Promise.resolve(element)).resolves.toBeOnTheScreen();
// @ts-expect-error Not a matcher
expect(element).toBeUnknown();

reactNativeTesting();
reactNativeTesting({ jestSetupFiles: ['./jest-setup.js'], platform: 'android' });
// @ts-expect-error Not a platform
reactNativeTesting({ platform: 'web' });

userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
