import * as React from 'react';

import { validateOptions } from './helpers/validate-options';
import { render } from './render';
import type { RefObject } from './types';

export type RenderHookResult<Result, Props> = {
  result: RefObject<Result>;
  rerender: (props: Props) => Promise<void>;
  unmount: () => Promise<void>;
};

export type RenderHookOptions<Props> = {
  /**
   * The initial props to pass to the hook.
   */
  initialProps?: Props;

  /**
   * Pass a React Component as the wrapper option to have it rendered around the inner element. This is most useful for creating
   * reusable custom render functions for common data providers.
   */
  // oxlint-disable-next-line typescript/no-explicit-any -- users can wrap with components that have any props
  wrapper?: React.ComponentType<any>;
};

export async function renderHook<Result, Props>(
  hookToRender: (props: Props) => Result,
  options?: RenderHookOptions<NoInfer<Props>>,
): Promise<RenderHookResult<Result, Props>> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the effect in `HookContainer` sets `current` before `renderHook` returns
  const result = React.createRef<Result>() as RefObject<Result>;

  function HookContainer({ hookProps }: { hookProps: Props }) {
    const renderResult = hookToRender(hookProps);
    React.useEffect(() => {
      result.current = renderResult;
    });

    return null;
  }

  const { initialProps, wrapper, ...rest } = options ?? {};
  validateOptions('renderHook', rest, renderHook);
  const renderOptions = wrapper ? { wrapper } : {};
  const { rerender: rerenderComponent, unmount } = await render(
    // @ts-expect-error since option can be undefined, initialProps can be undefined when it shouldn't be
    <HookContainer hookProps={initialProps} />,
    renderOptions,
  );

  return {
    result,
    rerender: (hookProps: Props) => rerenderComponent(<HookContainer hookProps={hookProps} />),
    unmount,
  };
}
