import { version } from 'react-native/package.json';

export interface Version {
  version: string;
  major: number;
  minor: number;
  patch: number;
}

export function getReactNativeVersion(): Version {
  const [major, minor, patch] = version.split('.');
  return {
    version,
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
  };
}
