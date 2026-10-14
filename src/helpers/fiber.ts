import type { Fiber, TestInstance } from 'test-renderer';

// Ref: https://github.com/facebook/react/blob/b618bbb4422693bbb8d387180687b3f510300f42/packages/react-reconciler/src/ReactWorkTags.js
const HOST_ROOT_TAG = 3;

// Ref: https://github.com/facebook/react/blob/b618bbb4422693bbb8d387180687b3f510300f42/packages/react-reconciler/src/ReactFiberTreeReflection.js
// Port of `findCurrentFiberUsingSlowPath`. Returns `fiber` where React throws, e.g. for unmounted fibers.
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
  if (a.tag !== HOST_ROOT_TAG) {
    return fiber;
  }

  return getRootCurrentFiber(a) === a ? fiber : alternate;
}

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
