jest.mock('plain-lib', () => ({
  ...jest.requireActual('plain-lib'),
  getActualPlainValue: () => jest.requireActual('plain-lib').getPlainValue(),
  getPlainValue: () => 'mocked value',
}));
jest.mock('ui-lib/insets', () => require('ui-lib/jest-mock'));
jest.mock('dual-lib', () => ({
  ...jest.requireActual('dual-lib'),
  getDualValue: () => 'mocked dual value',
}));
jest.mock('esm-lib', () => ({
  ...jest.requireActual('esm-lib'),
  getEsmValue: () => 'mocked ESM value',
}));
jest.mock('automock-lib');
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  getActualApiValue: () => jest.requireActual('./api').getApiValue(),
  getApiValue: () => 'mocked API value',
}));
jest.mock('@env', () => ({ API_URL: 'virtual URL' }), { virtual: true });
jest.mock('@react-native/missing', () => () => 'virtual React Native module', { virtual: true });
jest.mock('./generated/config', () => ({ __esModule: true, default: 'virtual config' }), {
  virtual: true,
});
jest.doMock('text-lib', () => 'mocked text');
jest.doMock(
  require.resolve('./index', { paths: [require('path').dirname(require.resolve('list-lib'))] }),
  () => ['mocked item'],
);
jest.mock('names-lib', () => ({ 'not-an-identifier': 'mocked value' }));
require('./setup-helpers/mocks');
