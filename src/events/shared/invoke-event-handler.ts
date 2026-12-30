import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { isInstanceMounted } from '../../helpers/component-tree';
import { getEventHandlerByEventType } from './handler';

export async function invokeEventHandler(
  instance: TestInstance,
  eventType: string,
  ...params: unknown[]
): Promise<boolean> {
  if (!isInstanceMounted(instance)) {
    return false;
  }

  const handler = getEventHandlerByEventType(instance.props, eventType);
  if (!handler) {
    return false;
  }

  await act(() => {
    handler(...params);
  });

  return true;
}
