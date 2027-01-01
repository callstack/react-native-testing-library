import type { TestInstance } from 'test-renderer';

import { getTestRunner } from './helpers/test-runner';
import type { RenderResult } from './render';

const SCREEN_ERROR = '`render` function has not been called';

const notImplemented = () => {
  throw new Error(SCREEN_ERROR);
};

interface Screen extends RenderResult {
  /** Set when nothing is rendered: before `render()`, and after `unmount()` or `cleanup()`. */
  isDetached?: boolean;
}

const defaultScreen: Screen = {
  isDetached: true,
  get container(): TestInstance {
    throw new Error(SCREEN_ERROR);
  },
  get root(): TestInstance | null {
    throw new Error(SCREEN_ERROR);
  },
  debug: notImplemented,
  rerender: notImplemented,
  unmount: notImplemented,
  toJSON: notImplemented,
  getByLabelText: notImplemented,
  getAllByLabelText: notImplemented,
  queryByLabelText: notImplemented,
  queryAllByLabelText: notImplemented,
  findByLabelText: notImplemented,
  findAllByLabelText: notImplemented,
  getByHintText: notImplemented,
  getAllByHintText: notImplemented,
  queryByHintText: notImplemented,
  queryAllByHintText: notImplemented,
  findByHintText: notImplemented,
  findAllByHintText: notImplemented,
  getByA11yHint: notImplemented,
  getAllByA11yHint: notImplemented,
  queryByA11yHint: notImplemented,
  queryAllByA11yHint: notImplemented,
  findByA11yHint: notImplemented,
  findAllByA11yHint: notImplemented,
  getByAccessibilityHint: notImplemented,
  getAllByAccessibilityHint: notImplemented,
  queryByAccessibilityHint: notImplemented,
  queryAllByAccessibilityHint: notImplemented,
  findByAccessibilityHint: notImplemented,
  findAllByAccessibilityHint: notImplemented,
  getByRole: notImplemented,
  getAllByRole: notImplemented,
  queryByRole: notImplemented,
  queryAllByRole: notImplemented,
  findByRole: notImplemented,
  findAllByRole: notImplemented,
  getByPlaceholderText: notImplemented,
  getAllByPlaceholderText: notImplemented,
  queryByPlaceholderText: notImplemented,
  queryAllByPlaceholderText: notImplemented,
  findByPlaceholderText: notImplemented,
  findAllByPlaceholderText: notImplemented,
  getByDisplayValue: notImplemented,
  getAllByDisplayValue: notImplemented,
  queryByDisplayValue: notImplemented,
  queryAllByDisplayValue: notImplemented,
  findByDisplayValue: notImplemented,
  findAllByDisplayValue: notImplemented,
  getByTestId: notImplemented,
  getAllByTestId: notImplemented,
  queryByTestId: notImplemented,
  queryAllByTestId: notImplemented,
  findByTestId: notImplemented,
  findAllByTestId: notImplemented,
  getByText: notImplemented,
  getAllByText: notImplemented,
  queryByText: notImplemented,
  queryAllByText: notImplemented,
  findByText: notImplemented,
  findAllByText: notImplemented,
};

export let screen: Screen = defaultScreen;

export function setRenderResult(renderResult: RenderResult) {
  screen = renderResult;
  getTestRunner()?.onScreenChange?.();
}

export function markAsDetached(renderResult: Screen) {
  renderResult.isDetached = true;
}

export function clearRenderResult() {
  screen = defaultScreen;
  getTestRunner()?.onScreenChange?.();
}
