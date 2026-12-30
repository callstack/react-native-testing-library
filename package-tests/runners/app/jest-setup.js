jest.mock('plain-lib', () => ({ getPlainValue: () => 'mocked value' }));
jest.mock('ui-lib/insets', () => require('ui-lib/jest-mock'));
