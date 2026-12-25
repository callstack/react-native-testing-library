import { ErrorWithStack } from './helpers/errors';
import type { WaitForOptions } from './wait-for';
import { waitFor } from './wait-for';

function isRemoved(result: unknown): boolean {
  return !result || (Array.isArray(result) && !result.length);
}

export async function waitForElementToBeRemoved<T>(
  expectation: () => T,
  options?: WaitForOptions,
): Promise<T> {
  const callSiteTimeoutError = new ErrorWithStack(
    'Timed out in waitForElementToBeRemoved.',
    waitForElementToBeRemoved,
  );

  const initialElements = expectation();
  if (isRemoved(initialElements)) {
    throw new ErrorWithStack(
      'The element(s) given to waitForElementToBeRemoved are already removed. waitForElementToBeRemoved requires that the element(s) exist(s) before waiting for removal.',
      waitForElementToBeRemoved,
    );
  }

  return await waitFor(() => {
    let result;
    try {
      result = expectation();
    } catch {
      return initialElements;
    }

    if (!isRemoved(result)) {
      throw callSiteTimeoutError;
    }

    return initialElements;
  }, options);
}
