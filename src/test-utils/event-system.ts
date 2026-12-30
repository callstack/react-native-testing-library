import { configure, getConfig } from '../config';

export function isModernEventSystem() {
  return getConfig().eventSystem === 'modern';
}

export function runInLegacyEventSystem() {
  beforeEach(() => {
    configure({ eventSystem: 'legacy' });
  });
}
