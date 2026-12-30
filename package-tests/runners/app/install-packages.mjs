import fs from 'node:fs';
import path from 'node:path';

// Git ignores `node_modules`, so copy the packages there. This also removes the compiled files, so each
// run starts with an empty cache.
const root = import.meta.dirname;
fs.rmSync(path.join(root, 'node_modules'), { force: true, recursive: true });
fs.cpSync(path.join(root, 'packages'), path.join(root, 'node_modules'), { recursive: true });
