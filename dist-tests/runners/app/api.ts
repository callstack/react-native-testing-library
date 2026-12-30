import { client } from './api-client';

export const getApiValue = (): string => 'actual API value';
export const getClientName = (): string => client.name;
