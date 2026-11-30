import type { Fiber } from 'test-renderer';

const HOST_ROOT_TAG = 3;

/**
 * Returns the current (committed) copy of `fiber`.
 *
 * Port of React's `findCurrentFiberUsingSlowPath`:
 * https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberTreeReflection.js
 *
 * Returns `fiber` where React would throw (e.g. unmounted fibers).
 */
export function getCurrentFiber(fiber: Fiber): Fiber {
  const alternate = fiber.alternate;
  if (alternate === null) {
    return fiber;
  }

  let a = fiber;
  let b = alternate;
  for (;;) {
    const parentA = a.return;
    if (parentA === null) {
      break;
    }

    const parentB = parentA.alternate;
    // istanbul ignore if -- React only creates such a parent for legacy-mode Suspense.
    if (parentB === null) {
      const nextParent = parentA.return;
      if (nextParent === null) {
        break;
      }
      a = b = nextParent;
      continue;
    }

    if (parentA.child === parentB.child) {
      const found = findInChildren(parentA, a, b);
      return found === b && found !== a ? alternate : fiber;
    }

    if (a.return !== b.return) {
      a = parentA;
      b = parentB;
    } else if (isChildOf(parentA, a) || isChildOf(parentB, b)) {
      a = parentA;
      b = parentB;
    } else {
      // istanbul ignore next -- React throws here: "Child was not found in either parent set".
      if (!isChildOf(parentA, b) && !isChildOf(parentB, a)) {
        return fiber;
      }
      a = parentB;
      b = parentA;
    }
  }

  // istanbul ignore if -- React clears `return` and `alternate` on deleted fibers.
  if (a.tag !== HOST_ROOT_TAG) {
    return fiber;
  }

  return (a.stateNode as { current: Fiber }).current === a ? fiber : alternate;
}

function findInChildren(parent: Fiber, a: Fiber, b: Fiber): Fiber | null {
  for (let child = parent.child; child !== null; child = child.sibling) {
    if (child === a || child === b) {
      return child;
    }
  }

  // istanbul ignore next -- React throws here: the child is in neither copy.
  return null;
}

function isChildOf(parent: Fiber, fiber: Fiber): boolean {
  for (let child = parent.child; child !== null; child = child.sibling) {
    if (child === fiber) {
      return true;
    }
  }

  return false;
}
