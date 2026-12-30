import type { TestInstance } from 'test-renderer';

import { getConfig } from '../../config';
import { getDisplayNoneBlocker } from '../../events/modern/pressability';
import { isPointerEventEnabled } from '../../events/shared/pointer-events';
import { isEditableTextInput } from '../../helpers/text-input';

export function shouldSkipTextInput(instance: TestInstance): boolean {
  return (
    !isEditableTextInput(instance) ||
    !isPointerEventEnabled(instance) ||
    getHiddenTextInputBlocker(instance) != null
  );
}

export function getHiddenTextInputBlocker(instance: TestInstance): TestInstance | null {
  return getConfig().eventSystem === 'modern' ? getDisplayNoneBlocker(instance) : null;
}
