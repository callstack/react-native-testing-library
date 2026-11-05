import type { TestInstance, TestNode } from 'test-renderer';

import { screen } from '../screen';

export function isTestInstance(node?: TestNode | null): node is TestInstance {
  return typeof node !== 'string' && typeof node?.type === 'string';
}

export function isInstanceMounted(instance: TestInstance): boolean {
  return !screen.isDetached && getContainerInstance(instance) === screen.container;
}

export function getInstanceSiblings(instance: TestInstance): TestInstance[] {
  const parent = instance.parent;
  if (!parent) {
    return [];
  }

  return parent.children.filter(
    (sibling): sibling is TestInstance => typeof sibling !== 'string' && sibling !== instance,
  );
}

export function getContainerInstance(instance: TestInstance) {
  let current = instance;
  while (current.parent) {
    current = current.parent;
  }

  return current;
}

/**
 * Returns the element itself or its nearest ancestor that matches the predicate.
 *
 * @param instance The element start traversing from.
 * @returns The matching element, or `null` when there is none.
 */
export function findClosestInstance(
  instance: TestInstance,
  predicate: (instance: TestInstance) => boolean,
): TestInstance | null {
  let current: TestInstance | null = instance;
  while (current != null && !predicate(current)) {
    current = current.parent;
  }

  return current;
}
