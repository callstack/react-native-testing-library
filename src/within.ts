import type { TestInstance } from 'test-renderer';

import type { ByDisplayValueQueries } from './queries/display-value';
import { bindByDisplayValueQueries } from './queries/display-value';
import type { ByHintTextQueries } from './queries/hint-text';
import { bindByHintTextQueries } from './queries/hint-text';
import type { ByLabelTextQueries } from './queries/label-text';
import { bindByLabelTextQueries } from './queries/label-text';
import type { ByPlaceholderTextQueries } from './queries/placeholder-text';
import { bindByPlaceholderTextQueries } from './queries/placeholder-text';
import type { ByRoleQueries } from './queries/role';
import { bindByRoleQueries } from './queries/role';
import type { ByTestIdQueries } from './queries/test-id';
import { bindByTestIdQueries } from './queries/test-id';
import type { ByTextQueries } from './queries/text';
import { bindByTextQueries } from './queries/text';

type Queries = ByTextQueries &
  ByTestIdQueries &
  ByDisplayValueQueries &
  ByPlaceholderTextQueries &
  ByLabelTextQueries &
  ByHintTextQueries &
  ByRoleQueries;

export function within(instance: TestInstance): Queries {
  return {
    ...bindByTextQueries(instance),
    ...bindByTestIdQueries(instance),
    ...bindByDisplayValueQueries(instance),
    ...bindByPlaceholderTextQueries(instance),
    ...bindByLabelTextQueries(instance),
    ...bindByHintTextQueries(instance),
    ...bindByRoleQueries(instance),
  };
}

export const getQueriesForInstance = within;
