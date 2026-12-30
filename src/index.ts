import './matchers/extend-expect';

import { getIsReactActEnvironment, setReactActEnvironment } from './act';
import { flushMicroTasks } from './flush-micro-tasks';
import { getTestRunner } from './helpers/test-runner';
import { cleanup } from './pure';

if (!process?.env?.RNTL_SKIP_AUTO_CLEANUP) {
  let previousIsReactActEnvironment = getIsReactActEnvironment();
  const hooks = {
    beforeAll: () => {
      previousIsReactActEnvironment = getIsReactActEnvironment();
      setReactActEnvironment(true);
    },
    afterEach: async () => {
      await flushMicroTasks();
      await cleanup();
    },
    afterAll: () => {
      setReactActEnvironment(previousIsReactActEnvironment);
    },
  };

  const testRunner = getTestRunner();
  if (testRunner) {
    testRunner.setLifecycleHooks(hooks);
  } else {
    if (typeof afterEach === 'function') {
      afterEach(hooks.afterEach);
    }

    if (typeof beforeAll === 'function' && typeof afterAll === 'function') {
      beforeAll(hooks.beforeAll);
      afterAll(hooks.afterAll);
    }
  }
}

export * from './pure';
