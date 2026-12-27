import { cp, mkdir, readFile, readdir, writeFile, access } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const three = dirname(require.resolve('three'));
const client = process.env.GITHUB_ACTIONS === 'true' ? 'dist' : 'dist/client';
await cp('public', client, { recursive: true });
const classes = (await readdir('public/classes')).filter(file => file.endsWith('.js'))
  .map(file => file.slice(0, -3)).sort((a, b) => Number(b === '2D') - Number(a === '2D') || a.localeCompare(b));
const ids = new Set();
for (const name of classes) {
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(name)) throw new Error(`Invalid class filename: ${name}`);
  const { default: projects } = await import(`../public/classes/${name}.js`);
  if (!Array.isArray(projects) || !projects.length) throw new Error(`No projects in ${name}`);
  const groups = new Set();
  for (const project of projects) {
    const { id, group, photoCount } = project;
    if (!/^[a-z0-9-]+$/.test(id ?? '') || ids.has(id) || !Number.isInteger(group) || group < 1 || groups.has(group)) throw new Error(`Invalid or duplicate project: ${name} / ${id}`);
    ids.add(id);
    groups.add(group);
    if (!Number.isInteger(photoCount) || photoCount < 1) throw new Error(`Invalid photo count: ${id}`);
    for (const key of ['title', 'titleEn', 'summary', 'summaryEn', 'alt', 'altEn']) {
      if (!project[key]?.trim()) throw new Error(`Missing ${key}: ${id}`);
    }
    for (const key of ['buildings', 'roads', 'start']) {
      if (!project[key]?.length) throw new Error(`Missing ${key}: ${id}`);
    }
    const views = ['thumb', 'model'];
    if (!project.noPlan) views.push('plan');
    for (let i = 2; i <= photoCount; i++) views.push(`model-${i}`);
    await Promise.all(views.map(view => access(`public/photos/${id}-${view}.webp`)));
  }
}
await writeFile(client + '/src/class-list.js', `export const classes = ${JSON.stringify(classes)};\n`);
const page = await readFile('public/index.html', 'utf8');
const englishPage = page
  .replace('<html lang="zh-Hant-HK">', '<html lang="en-HK">')
  .replace('<head>', '<head>\n    <base href="../">')
  .replace('元朗社區設計｜中二聯展', 'Yuen Long Community Design | Form 2 Exhibition')
  .replace('參觀 2A 至 2D 班同學嘅元朗社區設計，再行入佢哋設計嘅 3D 街區。', 'Explore projects from Classes 2A to 2D, then take a 3D walk through the neighbourhoods students designed for Yuen Long.');
await mkdir(client + '/en', { recursive: true });
await writeFile(client + '/en/index.html', englishPage);
await mkdir(client + '/vendor', { recursive: true });
for (const module of ['three.module.min.js', 'three.core.min.js']) {
  await cp(resolve(three, module), `${client}/vendor/${module}`);
}
await cp(resolve(three, '../LICENSE'), client + '/vendor/three-LICENSE.txt');

// Use the geometry helper from the same pinned Three.js release as the renderer.
const roundedBox = await readFile(resolve(three, '../examples/jsm/geometries/RoundedBoxGeometry.js'), 'utf8');
await writeFile(client + '/vendor/RoundedBoxGeometry.js', roundedBox.replace("from 'three'", "from './three.module.min.js'"));

if (client !== 'dist') {
  await mkdir('dist/server', { recursive: true });
  await cp('server/index.js', 'dist/server/index.js');
}
