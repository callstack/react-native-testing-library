import type { TestInstance } from 'test-renderer';

// External fact: some apps use `RCTText` directly for performance.
// https://blog.theodo.com/2023/10/native-views-rn-performance/
export const HOST_TEXT_NAMES = ['Text', 'RCTText'];
const HOST_VIEW_NAMES = ['View'];
const HOST_TEXT_INPUT_NAMES = ['TextInput'];
const HOST_IMAGE_NAMES = ['Image'];
const HOST_SWITCH_NAMES = ['RCTSwitch'];
const HOST_SCROLL_VIEW_NAMES = ['RCTScrollView'];
const HOST_MODAL_NAMES = ['Modal'];

export function isHostText(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_TEXT_NAMES.includes(instance.type);
}

export function isHostView(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_VIEW_NAMES.includes(instance.type);
}

export function isHostTextInput(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_TEXT_INPUT_NAMES.includes(instance.type);
}

export function isHostImage(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_IMAGE_NAMES.includes(instance.type);
}

export function isHostSwitch(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_SWITCH_NAMES.includes(instance.type);
}

export function isHostScrollView(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_SCROLL_VIEW_NAMES.includes(instance.type);
}

export function isHostModal(instance: TestInstance | null) {
  return typeof instance?.type === 'string' && HOST_MODAL_NAMES.includes(instance.type);
}
