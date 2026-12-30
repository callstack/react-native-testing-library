import * as values from './values';

jest.mock('helper-lib', () => ({ getName: () => `mocked ${values.suffix}` }));

export const mockTrack = jest.fn();

globalThis.helperMockTrack = mockTrack;
globalThis.helperValues = require('./values');
