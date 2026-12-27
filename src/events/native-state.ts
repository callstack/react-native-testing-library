import type { TestInstance } from 'test-renderer';

import type { Point, Size } from '../types';

export type NativeState = {
  valueForInstance: WeakMap<TestInstance, string>;
  contentOffsetForInstance: WeakMap<TestInstance, Point>;
  layoutSizeForInstance: WeakMap<TestInstance, Size>;
};

export const nativeState: NativeState = {
  valueForInstance: new WeakMap(),
  contentOffsetForInstance: new WeakMap(),
  layoutSizeForInstance: new WeakMap(),
};
