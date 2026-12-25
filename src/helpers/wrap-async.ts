/* istanbul ignore file -- `act` environment helpers run in every async test */

import { getIsReactActEnvironment, setReactActEnvironment } from '../act';
import { flushMicroTasks } from '../flush-micro-tasks';

/**
 * Run given async callback with temporarily disabled `act` environment. Flushes microtasks queue
 * before it restores the `act` environment.
 *
 * @param callback Async callback to run
 * @returns Result of the callback
 */
export async function wrapAsync<Result>(callback: () => Promise<Result>): Promise<Result> {
  const previousActEnvironment = getIsReactActEnvironment();
  setReactActEnvironment(false);

  try {
    const result = await callback();
    await flushMicroTasks();
    return result;
  } finally {
    setReactActEnvironment(previousActEnvironment);
  }
}
