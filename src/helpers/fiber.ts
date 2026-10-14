import type { Fiber, TestInstance } from 'test-renderer';

// React's `HostRoot` work tag. Not exported by any package, so mirrored from:
// https://github.com/facebook/react/blob/main/packages/react-reconciler/src/ReactWorkTags.js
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
    // React only creates such a parent for legacy-mode Suspense.
    // istanbul ignore if
    if (parentB === null) {
      const nextParent = parentA.return;
      if (nextParent === null) {
        break;
      }
      a = b = nextParent;
      continue;
    }

    if (parentA.child === parentB.child) {
      // `a` and `b` are distinct copies, so at most one is in the child list (or `a === b`).
      return isChildOf(parentA, b) && !isChildOf(parentA, a) ? alternate : fiber;
    }

    if (a.return !== b.return) {
      a = parentA;
      b = parentB;
    } else if (isChildOf(parentA, a) || isChildOf(parentB, b)) {
      a = parentA;
      b = parentB;
    } else {
      // React throws here: "Child was not found in either parent set".
      /* istanbul ignore next */
      if (!isChildOf(parentA, b) && !isChildOf(parentB, a)) {
        return fiber;
      }
      a = parentB;
      b = parentA;
    }
  }

  // React clears `return` and `alternate` on deleted fibers.
  // istanbul ignore if
  if (a.tag !== HOST_ROOT_TAG) {
    return fiber;
  }

  return getRootCurrentFiber(a) === a ? fiber : alternate;
}

/**
 * Returns the committed `HostRoot` fiber of the tree that `hostRoot` belongs to.
 */
export function getRootCurrentFiber(hostRoot: Fiber): Fiber {
  // A `HostRoot` fiber's `stateNode` is React's `FiberRoot`, whose `current` is the committed root.
  return (hostRoot.stateNode as { current: Fiber }).current;
}

function isChildOf(parent: Fiber, fiber: Fiber): boolean {
  for (let child = parent.child; child !== null; child = child.sibling) {
    if (child === fiber) {
      return true;
    }
  }

  return false;
}

/** Fibers of the composite components that render the element, nearest first. */
export function getCompositeOwnerFibers(instance: TestInstance): Fiber[] {
  const fibers: Fiber[] = [];
  let fiber = instance.unstable_fiber ? getCurrentFiber(instance.unstable_fiber).return : null;
  while (fiber != null) {
    // Like react-test-renderer's `ReactTestInstance._currentFiber()`: `return` can point to a stale
    // copy, whose props are from an older render.
    fiber = getCurrentFiber(fiber);
    // Stops at the next host element, or at the root container, which has no parent.
    if (fiber.return === null || typeof fiber.type === 'string') {
      break;
    }

    fibers.push(fiber);
    fiber = fiber.return;
  }

  return fibers;
}

/** Display name of a component type, e.g. `Pressable`, unwrapping `memo()` and `forwardRef()`. */
export function getComponentName(type: unknown): string | null {
  if (typeof type === 'function') {
    const component = type as { displayName?: string; name?: string };
    return component.displayName || component.name || null;
  }

  if (type != null && typeof type === 'object') {
    // `memo()` and `forwardRef()` wrap the component in `type` or `render`.
    const wrapper = type as { displayName?: string; type?: unknown; render?: unknown };
    return wrapper.displayName || getComponentName(wrapper.type ?? wrapper.render);
  }

  return null;
}
