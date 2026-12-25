import type { TestInstance } from 'test-renderer';

import { act } from '../../act';
import { ErrorWithStack } from '../../helpers/errors';
import { isHostScrollView } from '../../helpers/host-component-names';
import type { ScrollViewHostProps } from '../../helpers/host-props';
import type { UserEventInstance } from '../setup';
import { Interaction, warnAboutUnhandledInteraction } from '../utils';

export async function pullToRefresh(
  this: UserEventInstance,
  instance: TestInstance,
): Promise<void> {
  if (!isHostScrollView(instance)) {
    throw new ErrorWithStack(
      `pullToRefresh() works only with host "ScrollView" instances. Passed instance has type "${instance.type}".`,
      pullToRefresh,
    );
  }

  const interaction = new Interaction('pullToRefresh', instance);

  const props: ScrollViewHostProps = instance.props;
  const unrenderedRefreshControl = props.refreshControl;
  const refreshControlProps = unrenderedRefreshControl?.props;
  const hasHandler = typeof refreshControlProps?.onRefresh === 'function';
  if (hasHandler) {
    await act(() => {
      refreshControlProps?.onRefresh?.();
    });
  }

  interaction.recordEvent('refresh', hasHandler);
  warnAboutUnhandledInteraction(interaction);
}
