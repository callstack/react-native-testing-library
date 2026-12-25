import { ErrorWithStack } from './errors';
import { logger } from './logger';

/**
 * Validates that no unknown options are passed to a function.
 * Logs a warning if unknown options are found.
 *
 * @param functionName - The name of the function being called (for error messages)
 * @param restOptions - The rest object from destructuring that contains unknown options
 * @param callsite - The function where the validation is called from (e.g., render, renderHook).
 *   It is removed from the stack trace, so the warning points to the user's code.
 */
export function validateOptions(
  functionName: string,
  restOptions: Record<string, unknown>,
  // oxlint-disable-next-line typescript/no-unsafe-function-type -- `Error.captureStackTrace` accepts any function
  callsite: Function,
): void {
  const unknownKeys = Object.keys(restOptions);
  if (unknownKeys.length > 0) {
    const stackTraceError = new ErrorWithStack('STACK_TRACE_ERROR', callsite);
    const stackLines = stackTraceError.stack ? stackTraceError.stack.split('\n') : [];
    const [, ...userCallSites] = stackLines;
    const stackTrace = userCallSites.length > 0 ? `\n\n${userCallSites.join('\n')}` : '';
    logger.warn(
      `Unknown option(s) passed to ${functionName}: ${unknownKeys.join(', ')}${stackTrace}`,
    );
  }
}
