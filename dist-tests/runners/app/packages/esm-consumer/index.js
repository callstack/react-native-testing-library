import { API_URL } from '@env';
import dualLib, { getDualValue } from 'dual-lib';

export const getValues = () => [dualLib.getDualValue(), getDualValue()];
export const getEnvUrl = () => API_URL;
