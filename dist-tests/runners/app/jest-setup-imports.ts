import { getValue } from 'setup-consumer';
import { getValue as getEsmValue } from 'setup-esm-consumer';

const value = 'mocked value';
jest.mock('setup-lib', () => ({ getSetupValue: () => value }));

globalThis.setupValues = { value: getValue(), esmValue: getEsmValue() };
