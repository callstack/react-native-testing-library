import type { TestInstance } from 'test-renderer';

import { act } from '../act';
import { isInstanceMounted } from '../helpers/component-tree';
import { getEventHandlerFromProps } from './handler';

export async function dispatchEvent(
  instance: TestInstance,
  eventType: string,
  ...event: unknown[]
): Promise<boolean> {
  if (!isInstanceMounted(instance)) {
    return false;
  }

  const handler = getEventHandlerFromProps(instance.props, eventType);
  if (!handler) {
    return false;
  }

  await act(() => {
    handler(...event);
  });

  return true;
}
