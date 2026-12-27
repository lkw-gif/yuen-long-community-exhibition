import { classes } from './class-list.js?v=44';
export { classes };
const params = new URLSearchParams(globalThis.location?.search);
const requested = params.get('class')?.toUpperCase();
export const className = classes.includes(requested) ? requested : classes[0];
export const assembly = params.get('room') === 'assembly' || !params.has('class');
export const hallClasses = ['2A', '2B', '2C', '2D'];
const selected = assembly ? hallClasses.filter(name => classes.includes(name)) : [className];
const collections = await Promise.all(selected.map(async name => {
  const { default: projects, pending = [] } = await import(`../classes/${name}.js?v=44`);
  const upcoming = pending.filter(entry => !projects.some(p => p.group === entry.group))
    .map(entry => ({ ...entry, titleEn: entry.title, pending: true }));
  return [...projects, ...upcoming].sort((a,b) => a.group - b.group).filter(project => !assembly || project.group <= 4)
    .map(project => ({ ...project, className: name }));
}));
export const catalogue = collections.flat();
export const exhibits = catalogue.filter(item => !item.pending);

// Plan coordinates use percentages of the rectified plot, with north at the top.
// Buildings are [label, x, north–south position, width, depth, height in m, colour, form].
// Streets are [width in m, points, optional colour]. The scale is illustrative.
export const SIZE = { width: 132, depth: 70 };

// Colour key from the Class 2 community-model lesson sheet.
export const landUses = [
  { id: 'residential', zh: '住宅', en: 'Residential', colour: '#409ee7' },
  { id: 'commercial', zh: '商業', en: 'Commercial', colour: '#aa78d1' },
  { id: 'school', zh: '學校／社區', en: 'School / community', colour: '#f0d353' },
  { id: 'mall', zh: '商場', en: 'Shopping mall', colour: '#ed92bd' },
  { id: 'other', zh: '其他設施', en: 'Other facilities', colour: '#ed9a4b' },
  { id: 'green', zh: '綠化', en: 'Green space', colour: '#77b77c' },
  { id: 'square', zh: '廣場', en: 'Public square', colour: '#e8d2aa' },
  { id: 'footpath', zh: '行人路', en: 'Footpath', colour: '#bdc4cb' },
];
export const planFeatures = [
  { id: 'road', zh: '道路', en: 'Road', colour: '#f0f5fa' },
  { id: 'water', zh: '水域', en: 'Water', colour: '#5acfd4' },
];

export function world(x, y) {
  return [(x / 100 - 0.5) * SIZE.width, (y / 100 - 0.5) * SIZE.depth];
}

export function photo(exhibit, view = 'model', angle = 1) {
  const suffix = view === 'model' && angle > 1 ? `-${angle}` : '';
  return `./photos/${exhibit.id}-${view}${suffix}.webp`;
}

export function groupLabel(exhibit) {
  return `${exhibit.className} 第 ${exhibit.group} 組`;
}

export function groupLabelEn(exhibit) {
  return `Class ${exhibit.className} · Group ${exhibit.group}`;
}
