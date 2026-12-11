import { cp, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const three = dirname(require.resolve('three'));
await cp('public', 'dist', { recursive: true });
await mkdir('dist/vendor', { recursive: true });
for (const module of ['three.module.min.js', 'three.core.min.js']) {
  await cp(resolve(three, module), `dist/vendor/${module}`);
}
await cp(resolve(three, '../LICENSE'), 'dist/vendor/three-LICENSE.txt');
