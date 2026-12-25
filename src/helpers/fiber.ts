import type { Fiber } from 'test-renderer';

const REACT_HOST_ROOT_WORK_TAG = 3;

/**
 * Returns the current (committed) copy of `fiber`.
 *
 * Port of React's `findCurrentFiberUsingSlowPath`:
 * https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactFiberTreeReflection.js
 * No package exports the work tags, so they are copied from:
 * https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactWorkTags.js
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
    // istanbul ignore if -- React only creates such a parent for legacy-mode Suspense
    if (parentB === null) {
      const nextParent = parentA.return;
      if (nextParent === null) {
        break;
      }
      a = b = nextParent;
      continue;
    }

    if (parentA.child === parentB.child) {
      return isListedInsteadOf(parentA, b, a) ? alternate : fiber;
    }

    if (a.return !== b.return) {
      a = parentA;
      b = parentB;
    } else if (isChildOf(parentA, a) || isChildOf(parentB, b)) {
      a = parentA;
      b = parentB;
    } else {
      /* istanbul ignore next -- React throws here: "Child was not found in either parent set" */
      if (!isChildOf(parentA, b) && !isChildOf(parentB, a)) {
        return fiber;
      }
      a = parentB;
      b = parentA;
    }
  }

  // istanbul ignore if -- React clears `return` and `alternate` on deleted fibers
  if (a.tag !== REACT_HOST_ROOT_WORK_TAG) {
    return fiber;
  }

  return getRootCurrentFiber(a) === a ? fiber : alternate;
}

/**
 * Returns the committed `HostRoot` fiber of the tree that `hostRoot` belongs to.
 */
export function getRootCurrentFiber(hostRoot: Fiber): Fiber {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React types `stateNode` as `any`, but it is a `FiberRoot` on a `HostRoot` fiber
  return (hostRoot.stateNode as { current: Fiber }).current;
}

function isListedInsteadOf(parent: Fiber, fiber: Fiber, otherFiber: Fiber): boolean {
  return isChildOf(parent, fiber) && !isChildOf(parent, otherFiber);
}

function isChildOf(parent: Fiber, fiber: Fiber): boolean {
  for (let child = parent.child; child !== null; child = child.sibling) {
    if (child === fiber) {
      return true;
    }
  }

  return false;
}
