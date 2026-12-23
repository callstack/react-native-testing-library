import type { TestInstance, TestNode } from 'test-renderer';

import { screen } from '../screen';

/**
 * Checks if the given element is a host element.
 * @param node The element to check.
 */
export function isTestInstance(node?: TestNode | null): node is TestInstance {
  return typeof node !== 'string' && typeof node?.type === 'string';
}

/**
 * Checks if the given element is in the currently rendered tree.
 * @param instance The element to check.
 */
export function isInstanceMounted(instance: TestInstance): boolean {
  try {
    return getContainerInstance(instance) === screen.container;
  } catch {
    // `screen.container` throws when nothing is rendered, e.g. after `screen.unmount()`.
    return false;
  }
}

/**
 * Returns host siblings for given element.
 * @param instance The element start traversing from.
 */
export function getInstanceSiblings(instance: TestInstance): TestInstance[] {
  // Should not happen
  const parent = instance.parent;
  if (!parent) {
    return [];
  }

  return parent.children.filter(
    (sibling) => typeof sibling !== 'string' && sibling !== instance,
  ) as TestInstance[];
}

/**
 * Returns the container element of the tree.
 *
 * @param instance The element start traversing from.
 * @returns The container element of the tree.
 */
export function getContainerInstance(instance: TestInstance) {
  let current = instance;
  while (current.parent) {
    current = current.parent;
  }

  return current;
}
