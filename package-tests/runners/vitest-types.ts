import { expect, vi } from 'vitest';

import { userEvent } from '../..';
import { reactNative } from '../../vitest';

const element: unknown = null;

expect(element).toBeOnTheScreen();
expect(element).not.toHaveTextContent('Hello', { exact: false });
void expect(Promise.resolve(element)).resolves.toBeOnTheScreen();
// @ts-expect-error Not a matcher
expect(element).toBeUnknown();

reactNative();
reactNative({ jestSetupFiles: ['./jest-setup.js'], platform: 'android' });
// @ts-expect-error Not a platform
reactNative({ platform: 'web' });

userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
userEvent.setup({ advanceTimers: vi.advanceTimersByTimeAsync });
