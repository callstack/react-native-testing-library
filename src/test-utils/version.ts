export interface Version {
  version: string;
  major: number;
  minor: number;
  patch: number;
}

export function getReactNativeVersion(): Version {
  // oxlint-disable-next-line typescript/no-require-imports
  const version = require('react-native/package.json').version;
  const [major, minor, patch] = version.split('.');
  return {
    version,
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
  };
}
