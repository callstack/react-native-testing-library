import './matchers/extend-expect';

import { getIsReactActEnvironment, setReactActEnvironment } from './act';
import { flushMicroTasks } from './flush-micro-tasks';
import { cleanup } from './pure';

if (!process?.env?.RNTL_SKIP_AUTO_CLEANUP) {
  const isAutoCleanupSupported = typeof afterEach === 'function';
  if (isAutoCleanupSupported) {
    afterEach(async () => {
      await flushMicroTasks();
      await cleanup();
    });
  }

  if (typeof beforeAll === 'function' && typeof afterAll === 'function') {
    let previousIsReactActEnvironment = getIsReactActEnvironment();
    beforeAll(() => {
      previousIsReactActEnvironment = getIsReactActEnvironment();
      setReactActEnvironment(true);
    });

    afterAll(() => {
      setReactActEnvironment(previousIsReactActEnvironment);
    });
  }
}

export * from './pure';
