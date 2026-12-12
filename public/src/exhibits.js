import { classes } from './class-list.js';
export { classes };
const requested = new URLSearchParams(globalThis.location?.search).get('class')?.toUpperCase();
export const className = classes.includes(requested) ? requested : classes[0];
const { default: projects } = await import(`../classes/${className}.js`);
export const exhibits = projects.map(project => ({ ...project, className }));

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
