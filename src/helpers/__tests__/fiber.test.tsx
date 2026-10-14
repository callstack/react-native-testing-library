import * as React from 'react';
import { Text, View } from 'react-native';
import type { Fiber } from 'test-renderer';

import { act, render, screen } from '../..';
import {
  getComponentName,
  getCompositeOwnerFibers,
  getCurrentFiber,
  getRootCurrentFiber,
} from '../fiber';

function getMisresolvedFibers(): string[] {
  return getCommittedFibers()
    .filter(
      (fiber) =>
        getCurrentFiber(fiber) !== fiber ||
        (fiber.alternate !== null && getCurrentFiber(fiber.alternate) !== fiber),
    )
    .map(formatFiberLabel);
}

// External fact: when a test compares fibers and fails, Jest prints the full cyclic fiber graph.
function formatFiberLabel(fiber: Fiber): string {
  return [fiber.tag, fiber.type?.displayName ?? fiber.type?.name ?? fiber.type].join(':');
}

function getCommittedFibers(): Fiber[] {
  const fibers: Fiber[] = [];
  const visit = (fiber: Fiber | null) => {
    for (; fiber !== null; fiber = fiber.sibling) {
      fibers.push(fiber);
      visit(fiber.child);
    }
  };
  const committedRoot = getRootCurrentFiber(getHostRoot());
  visit(committedRoot);
  return fibers;
}

function getHostRoot(): Fiber {
  let fiber = getFiber('anchor');
  while (fiber.return !== null) {
    fiber = fiber.return;
  }
  return fiber;
}

function getFiber(testID: string): Fiber {
  const fiber = screen.getByTestId(testID).unstable_fiber;
  if (fiber === null) {
    throw new Error(`No fiber for ${testID}`);
  }
  return fiber;
}

const Memoized = React.memo(function Memoized({ value }: { value: number }) {
  return (
    <View>
      <Text>{value}</Text>
    </View>
  );
});

function UseMemoHost(_props: { value: number }) {
  return React.useMemo(() => <View />, []);
}

const never = new Promise<never>(() => {});
function Suspending(): React.ReactNode {
  return React.use(never);
}

type SetStep = (step: number) => void;

function AppWithFiberChangesOnEachStep({
  setStepRef,
}: {
  setStepRef: React.RefObject<SetStep | null>;
}) {
  const [step, setStep] = React.useState(0);
  setStepRef.current = setStep;
  const keys = step % 2 === 0 ? ['a', 'b', 'c'] : ['c', 'a', 'b'];
  return (
    <View testID="anchor">
      <Text>{step}</Text>
      <Memoized value={Math.floor(step / 2)} />
      <UseMemoHost value={step} />
      {keys.map((key) => (
        <View key={key} />
      ))}
      {step % 3 === 1 ? <Text>toggled</Text> : null}
      <React.Suspense fallback={<Text>fallback</Text>}>
        <View testID="primary" />
        {step % 4 === 2 ? <Suspending /> : null}
      </React.Suspense>
    </View>
  );
}

test('resolves both copies of every committed fiber to the committed one', async () => {
  const setStepRef = React.createRef<SetStep>();
  await render(<AppWithFiberChangesOnEachStep setStepRef={setStepRef} />);
  expect(getMisresolvedFibers()).toEqual([]);

  for (let step = 1; step <= 8; step++) {
    await act(() => setStepRef.current?.(step));
    expect(getMisresolvedFibers()).toEqual([]);
  }
});

test('returns an unmounted fiber as is', async () => {
  const setStepRef = React.createRef<SetStep>();
  await render(<AppWithFiberChangesOnEachStep setStepRef={setStepRef} />);
  await act(() => setStepRef.current?.(1));
  const fiber = getFiber('primary');

  await screen.unmount();
  expect(getCurrentFiber(fiber)).toBe(fiber);
});

function Inner() {
  return <View testID="view" />;
}

const MemoizedInner = React.memo(Inner);

describe('getCompositeOwnerFibers()', () => {
  it('returns composites up to the next host element, nearest first', async () => {
    function Outer() {
      return <MemoizedInner />;
    }

    await render(
      <View>
        <Outer />
      </View>,
    );

    const names = getCompositeOwnerFibers(screen.getByTestId('view')).map((fiber) =>
      getComponentName(fiber.type),
    );
    expect(names).toEqual(['View', 'Inner', 'Outer']);
  });
});

describe('getComponentName()', () => {
  it('returns the name of a function component', () => {
    expect(getComponentName(Inner)).toBe('Inner');
  });

  it('prefers displayName', () => {
    function Named() {
      return null;
    }
    Named.displayName = 'CustomName';
    expect(getComponentName(Named)).toBe('CustomName');
  });

  it('unwraps memo() and forwardRef()', () => {
    expect(getComponentName(React.memo(Inner))).toBe('Inner');
    expect(getComponentName(React.forwardRef(Inner))).toBe('Inner');
  });

  it('prefers displayName of the wrapper', () => {
    const Wrapped = React.memo(Inner);
    Wrapped.displayName = 'Wrapped';
    expect(getComponentName(Wrapped)).toBe('Wrapped');
  });

  it('returns null for unnamed or unknown types', () => {
    expect(getComponentName(() => null)).toBeNull();
    expect(getComponentName('View')).toBeNull();
    expect(getComponentName(null)).toBeNull();
    expect(getComponentName({})).toBeNull();
  });
});
