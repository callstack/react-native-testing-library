import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/pure.ts',
    'src/matchers/index.ts',
    'src/modern-types/index.ts',
    // Internal, but existing projects import these from `dist/`
    'src/matchers/extend-expect.ts',
    'src/matchers/types.ts',
    'src/helpers/host-component-names.ts',
    // Internal, but `modern-types` augments it. Without an own entry, the published augmentation has no effect
    'src/events/register.ts',
  ],
  format: 'cjs',
  dts: true,
  sourcemap: true,
  hash: false,
  fixedExtension: false,
  tsconfig: 'tsconfig.release.json',
  outputOptions: { strict: true, esModule: true },
  checks: { legacyCjs: false },
});
