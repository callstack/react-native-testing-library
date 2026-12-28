import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/pure.ts',
    'src/matchers/index.ts',
    // Internal, but existing projects import it from `dist/`
    'src/matchers/extend-expect.ts',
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
