import dualLib, { getDualValue } from 'dual-lib';

export const getValues = () => [dualLib.getDualValue(), getDualValue()];
