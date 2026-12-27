import type { TestInstance } from 'test-renderer';

import { getConfig } from '../config';
import type { CommonQueryOptions } from '../queries/options';
import { isHiddenFromAccessibility } from './accessibility';

type FindAllOptions = CommonQueryOptions & {
  matchDeepestOnly?: boolean;
};

export function findAll(
  root: TestInstance,
  predicate: (instance: TestInstance) => boolean,
  options: FindAllOptions = {},
): TestInstance[] {
  const { matchDeepestOnly } = options;
  const results = root.queryAll(predicate, { matchDeepestOnly });

  const includeHiddenElements =
    options?.includeHiddenElements ?? options?.hidden ?? getConfig()?.defaultIncludeHiddenElements;

  if (includeHiddenElements) {
    return results;
  }

  const cache = new WeakMap<TestInstance>();
  return results.filter((instance) => !isHiddenFromAccessibility(instance, { cache }));
}
