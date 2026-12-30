jest.mock('plain-lib', () => ({ getPlainValue: () => 'mocked value' }));
jest.mock('ui-lib/insets', () => require('ui-lib/jest-mock'));
jest.mock('dual-lib', () => ({ getDualValue: () => 'mocked dual value' }));
jest.mock('./api', () => ({ getApiValue: () => 'mocked API value' }));
