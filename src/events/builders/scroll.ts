import type { Point, Size } from '../../types';
import { baseSyntheticEvent } from './base';

export type ScrollEventOptions = {
  contentSize?: Size;
  layoutMeasurement?: Size;
};

export function buildScrollEvent(offset: Point = { y: 0, x: 0 }, options?: ScrollEventOptions) {
  return {
    ...baseSyntheticEvent(),
    nativeEvent: {
      contentInset: { bottom: 0, left: 0, right: 0, top: 0 },
      contentOffset: { y: offset.y, x: offset.x },
      contentSize: {
        height: options?.contentSize?.height ?? 0,
        width: options?.contentSize?.width ?? 0,
      },
      layoutMeasurement: {
        height: options?.layoutMeasurement?.height ?? 0,
        width: options?.layoutMeasurement?.width ?? 0,
      },
      responderIgnoreScroll: true,
      target: 0,
      velocity: { y: 0, x: 0 },
    },
  };
}
