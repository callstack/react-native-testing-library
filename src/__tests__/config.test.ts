import { configure, getConfig, resetToDefaults } from '../config';
import { _console } from '../helpers/logger';

beforeEach(() => {
  resetToDefaults();
  jest.spyOn(_console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('getConfig() returns existing configuration', () => {
  expect(getConfig().asyncUtilTimeout).toEqual(1000);
  expect(getConfig().defaultIncludeHiddenElements).toEqual(false);
  expect(getConfig().unstable_eventSystem).toEqual('legacy');
});

test('configure() overrides existing config values', () => {
  configure({ asyncUtilTimeout: 5000 });
  configure({ defaultDebugOptions: { message: 'debug message' } });
  expect(getConfig()).toEqual({
    asyncUtilTimeout: 5000,
    defaultDebugOptions: { message: 'debug message' },
    defaultIncludeHiddenElements: false,
    eventDiagnostics: false,
    unstable_eventSystem: 'legacy',
  });
});

test('configure() sets unstable_eventSystem', () => {
  configure({ unstable_eventSystem: 'modern' });
  expect(getConfig().unstable_eventSystem).toEqual('modern');

  configure({ asyncUtilTimeout: 2000 });
  expect(getConfig().unstable_eventSystem).toEqual('modern');

  resetToDefaults();
  expect(getConfig().unstable_eventSystem).toEqual('legacy');
});

test('resetToDefaults() resets config to defaults', () => {
  configure({
    asyncUtilTimeout: 5000,
    defaultIncludeHiddenElements: true,
  });
  expect(getConfig().asyncUtilTimeout).toEqual(5000);
  expect(getConfig().defaultIncludeHiddenElements).toEqual(true);

  resetToDefaults();
  expect(getConfig().asyncUtilTimeout).toEqual(1000);
  expect(getConfig().defaultIncludeHiddenElements).toEqual(false);
});

test('resetToDefaults() resets internal config to defaults', () => {
  configure({ asyncUtilTimeout: 2000 });
  expect(getConfig().asyncUtilTimeout).toBe(2000);

  resetToDefaults();
  expect(getConfig().asyncUtilTimeout).toBe(1000);
});

test('configure handles alias option defaultHidden', () => {
  expect(getConfig().defaultIncludeHiddenElements).toEqual(false);

  configure({ defaultHidden: true });
  expect(getConfig().defaultIncludeHiddenElements).toEqual(true);
});

test('does not warn when no options are passed', () => {
  configure({});

  expect(_console.warn).not.toHaveBeenCalled();
});

test('does not warn when only valid options are passed', () => {
  configure({
    asyncUtilTimeout: 2000,
    defaultIncludeHiddenElements: true,
    defaultDebugOptions: { message: 'test' },
    defaultHidden: false,
    unstable_eventSystem: 'modern',
  });

  expect(_console.warn).not.toHaveBeenCalled();
});

test('warns when unknown option is passed', () => {
  // @ts-expect-error: checks a value that the types do not permit
  configure({ unknownOption: 'value' });

  expect(_console.warn).toHaveBeenCalledTimes(1);
  const warningMessage = jest.mocked(_console.warn).mock.calls[0][0];
  expect(warningMessage).toContain('Unknown option(s) passed to configure: unknownOption');
  expect(warningMessage).toContain('config.test.ts');
});
