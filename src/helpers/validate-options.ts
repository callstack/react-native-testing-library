import { ErrorWithStack } from './errors';
import { logger } from './logger';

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
