import fs from 'node:fs';
import path from 'node:path';

// Git ignores `node_modules`, so copy the packages there. This also removes the compiled files, so each
// run starts with an empty cache.
const root = import.meta.dirname;
fs.rmSync(path.join(root, 'node_modules'), { force: true, recursive: true });
fs.cpSync(path.join(root, 'packages'), path.join(root, 'node_modules'), { recursive: true });

// The layout of Yarn with `nodeLinker: pnpm`
const storePackages = {
  '@store/ui-lib': '@store-ui-lib-virtual-0a1b2c3d4e',
  'store-condition-lib': 'store-condition-lib-npm-1.0.0-0a1b2c3d4e',
};
for (const [name, id] of Object.entries(storePackages)) {
  const link = path.join(root, 'node_modules', name);
  const target = path.join(root, 'node_modules/.store', id, 'package');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.renameSync(link, target);
  fs.symlinkSync(target, link, 'junction');
}
