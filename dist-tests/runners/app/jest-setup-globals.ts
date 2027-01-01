import { jest } from '@jest/globals';
import mockUiLib from 'setup-ui-lib/jest-mock';
import { getValues } from 'setup-ui-wrapper';

jest.mock('setup-ui-lib', () => mockUiLib);

globalThis.setupUiValues = getValues();
