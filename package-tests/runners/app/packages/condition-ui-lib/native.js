import { API_URL } from '@env';
import * as conditionLib from 'condition-lib';
import { entry as typescriptEntry } from 'platform-ui-lib';

export const getEnvUrl = () => API_URL;
export const entry = 'react-native';
export { conditionLib, typescriptEntry };
export { default as privateEntry } from '#private';
