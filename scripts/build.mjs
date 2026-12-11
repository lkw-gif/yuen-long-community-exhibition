import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const three = dirname(require.resolve('three'));
await cp('public', 'dist', { recursive: true });
const page = await readFile('public/index.html', 'utf8');
const englishPage = page
  .replace('<html lang="zh-Hant-HK">', '<html lang="en-HK">')
  .replace('<head>', '<head>\n    <base href="../">')
  .replace('元朗社區設計｜2D 虛擬展覽', 'Yuen Long Community Design | Class 2D Exhibition')
  .replace('參觀 2D 班四組同學嘅元朗社區設計，再行入佢哋設計嘅 3D 街區。', 'Explore four Class 2D projects, then take a 3D walk through the neighbourhoods students designed for Yuen Long.');
await mkdir('dist/en', { recursive: true });
await writeFile('dist/en/index.html', englishPage);
await mkdir('dist/vendor', { recursive: true });
for (const module of ['three.module.min.js', 'three.core.min.js']) {
  await cp(resolve(three, module), `dist/vendor/${module}`);
}
await cp(resolve(three, '../LICENSE'), 'dist/vendor/three-LICENSE.txt');
