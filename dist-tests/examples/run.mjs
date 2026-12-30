/**
 * Installs the packed library in a copy of an example app, and runs the tests of the app in Vitest or Bun.
 *
 * Usage: node dist-tests/examples/run.mjs <basic|cookbook> <vitest|bun>
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [app, runner] = process.argv.slice(2);
if (!['basic', 'cookbook'].includes(app) || !['vitest', 'bun'].includes(runner)) {
  throw new Error('Usage: node dist-tests/examples/run.mjs <basic|cookbook> <vitest|bun>');
}

const root = path.resolve(import.meta.dirname, '../..');
const workspace = fs.mkdtempSync(path.join(os.tmpdir(), `rntl-${app}-${runner}-`));
const appDirectory = path.join(workspace, 'app');

try {
  copyApp();
  installDependencies();
  runTests();
} finally {
  fs.rmSync(workspace, { force: true, recursive: true });
}

function copyApp() {
  const source = path.join(root, 'examples', app);
  // Without `node_modules` and other files that Git ignores
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: source, encoding: 'utf8' });
  for (const file of files.split('\0').filter(Boolean)) {
    fs.cpSync(path.join(source, file), path.join(appDirectory, file));
  }
  fs.cpSync(path.join(import.meta.dirname, app), appDirectory, { recursive: true });
  fs.cpSync(
    path.join(import.meta.dirname, 'jest-global.ts'),
    path.join(appDirectory, 'jest-global.ts'),
  );
}

function installDependencies() {
  run('pnpm', ['pack', '--pack-destination', workspace], root);
  const archive = fs.readdirSync(workspace).find((file) => file.endsWith('.tgz'));

  const { devDependencies } = readPackage(root);
  const { dependencies } = readPackage(appDirectory);
  const [expoMajor] = dependencies.expo.match(/\d+/);
  run(
    'pnpm',
    [
      'add',
      '--save-dev',
      `@testing-library/react-native@file:${path.join(workspace, archive)}`,
      `@react-native/babel-preset@${dependencies['react-native']}`,
      `jest-expo@~${expoMajor}.0.0`,
      `vite@${devDependencies.vite}`,
      `vitest@${devDependencies.vitest}`,
    ],
    appDirectory,
  );
}

function runTests() {
  // The other tests of the cookbook expect the components of iOS, also in Jest
  const isAndroidCookbook = app === 'cookbook' && process.env.TEST_PLATFORM === 'android';
  const testFiles = isAndroidCookbook ? ['expo.test.tsx'] : [];
  if (runner === 'vitest') {
    run('pnpm', ['exec', 'vitest', 'run', ...testFiles], appDirectory);
  } else {
    run('bun', ['test', '--isolate', ...testFiles], appDirectory);
  }
}

function readPackage(directory) {
  return JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
}

function run(command, args, cwd) {
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}
