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

export const exhibits = [
  {
    id: '2d-1', className: '2D', group: 1, title: '街角天際線', accent: '#c64362', photoCount: 3,
    titleEn: 'Street Corner Skyline',
    summary: '粉紅高塔、白色雙塔同紅色尖頂，沿住街道排出高低錯落嘅天際線。',
    summaryEn: 'A tall pink tower, white twin towers and a red spire give the street a skyline of different heights.',
    alt: '桌上模型可見粉紅色細長高塔、白色雙塔同紅色尖頂建築。',
    altEn: 'A tabletop model with a slender pink tower, white twin towers and a red spire.',
    buildings: [
      ['白色雙塔', 54, 25, 16, 24, 29, '#e9e4df', 'twin'],
      ['白色階梯樓', 46, 69, 16, 18, 19, '#fef5e8', 'steps'],
      ['粉紅高塔', 69, 80, 8, 14, 47, '#eeb3c7', 'slender'],
      ['紅色尖頂', 87, 37, 9, 14, 35, '#b32e35', 'spire'],
    ],
    plots: [
      [16, 33, 12, 29, '#e78db3'], [29, 33, 12, 29, '#394b7c'], [53, 32, 20, 15, '#3f65a0'],
      [46, 70, 22, 25, '#655385'], [23, 84, 15, 14, '#ec964e'], [69, 82, 15, 22, '#e78b4e'],
    ],
    plotUses: ['mall', 'residential', 'residential', 'commercial', 'other', 'other'],
    parks: [[[35, 17], [48, 17], [48, 43], [35, 43]], [[76, 42], [84, 42], [83, 60], [76, 62]]],
    roads: [
      [6.2, [[7, 92], [7, 13], [42, 13]]], [7.4, [[5, 93], [60, 93], [61, 54], [74, 54], [71, 21], [79, 17]]],
      [6.5, [[7, 56], [57, 56], [61, 54]]], [6.3, [[35, 53], [35, 92]]],
      [6.8, [[60, 93], [72, 93], [80, 72], [91, 48], [98, 21]]],
    ],
    crossings: [[28, 56, 'x'], [61, 58, 'z'], [78, 75, 'z']], start: [34, 92, 0.78],
  },
  {
    id: '2d-2', className: '2D', group: 2, title: '色彩街坊', accent: '#c8762c', photoCount: 5,
    titleEn: 'A Colourful Neighbourhood',
    summary: '粉紅大樓、白塔同藍色低座散佈喺唔同色塊上，街區東面留有三角形綠地。',
    summaryEn: 'A pink high-rise, a white tower and a low blue building sit on coloured plots. A triangular green space lies to the east of the neighbourhood.',
    alt: '粉紅色方形大樓與白塔立於不同顏色嘅地塊，前方有藍色低座。',
    altEn: 'A square pink high-rise and white tower on coloured plots, with a low blue building in front.',
    buildings: [
      ['白色低座', 19, 30, 14, 25, 7, '#f5eddf', 'court'],
      ['白色尖冠塔', 43, 66, 10, 16, 29, '#e9e7e0', 'cap'],
      ['粉紅大樓', 64, 39, 20, 29, 39, '#e9a0bf', 'glass'],
      ['藍色低座', 64, 74, 14, 17, 7, '#2985ad', 'arcade'],
    ],
    plots: [
      [19, 53, 15, 34, '#edc34d'], [45, 64, 17, 31, '#80bdd9'], [45, 38, 16, 17, '#e5843c'],
      [64, 41, 30, 35, '#e07da8'], [64, 74, 22, 25, '#e78e51'], [81, 71, 12, 26, '#6ca9d1'],
    ],
    plotUses: ['school', 'residential', 'other', 'mall', 'other', 'residential'],
    parks: [[[77, 20], [94, 18], [89, 45], [82, 59], [78, 52]]],
    water: [[[3, 28], [9, 27], [10, 88], [3, 88]]],
    roads: [
      [6.8, [[4, 16], [98, 16]], '#87665c'], [7.8, [[5, 91], [91, 91], [98, 96]], '#87665c'],
      [7.4, [[33, 17], [33, 92]]], [5.5, [[35, 53], [50, 53]]],
      [6.1, [[94, 16], [90, 34], [86, 54], [87, 72], [91, 92]], '#87665c'],
    ],
    crossings: [[33, 24, 'z'], [38, 91, 'x']], start: [33, 84, 0],
  },
  {
    id: '2d-3', className: '2D', group: 3, title: '大樹下嘅社區', accent: '#53864c', photoCount: 4,
    titleEn: 'Life Around the Big Tree',
    summary: '大樹立喺街區中央，紅藍樓群同粉紅建築圍住佢，白色橋形構件橫過通道。',
    summaryEn: 'Red, blue and pink buildings surround a large tree at the centre of the neighbourhood. Small white bridges span the pathways.',
    alt: '中央大樹旁邊有紅藍高樓、粉紅建築、白色橋形構件同大片綠地。',
    altEn: 'Red and blue towers, a pink building, small white bridges and green spaces around a large central tree.',
    buildings: [
      ['藍色板樓', 23, 32, 19, 13, 23, '#3386ad', 'slab'],
      ['紅色雙塔', 21, 57, 19, 17, 27, '#bd4d39', 'twin'],
      ['粉紅大樓', 57, 38, 21, 24, 29, '#efb5c6', 'steps'],
    ],
    plots: [[23, 45, 28, 41, '#9e654d'], [57, 35, 25, 30, '#e68cac'], [63, 79, 25, 16, '#7e729e'], [82, 69, 10, 18, '#dbb343']],
    plotUses: [null, 'mall', null, null],
    parks: [
      [[36, 54], [48, 53], [48, 68], [39, 73], [34, 65]],
      [[64, 72], [86, 65], [87, 82], [64, 87]], [[72, 24], [96, 19], [90, 49], [72, 48]],
    ],
    water: [[[4, 23], [11, 22], [11, 63], [38, 67], [43, 75], [30, 81], [4, 72]]],
    bridges: [[60, 77, 0, 9.5], [69, 39, Math.PI / 2, 7.8]], heroTree: [42, 61],
    roads: [
      [7.2, [[4, 91], [81, 91], [97, 58], [98, 22]]], [6.2, [[37, 91], [36, 81], [64, 78], [69, 64], [70, 21]]],
      [5.6, [[34, 28], [34, 50], [42, 49], [50, 54], [64, 58], [69, 58]]],
      [5.0, [[12, 76], [37, 81], [52, 83]], '#6a607f'],
    ],
    crossings: [[25, 91, 'x'], [71, 69, 'z']], start: [38, 88, -0.2],
  },
  {
    id: '2d-4', className: '2D', group: 4, title: '綠帶之間', accent: '#416da4', photoCount: 7,
    titleEn: 'Between the Greenbelts',
    summary: '藍色同深色樓群沿街分佈，綠帶穿過模型中央，串連幾塊開放空間。',
    summaryEn: 'Blue and dark-coloured buildings line the streets. A green corridor links several open spaces through the middle of the model.',
    alt: '藍色同黑色高樓分佈於草地同彎折道路兩側，左方有藍色色帶。',
    altEn: 'Blue and black towers flank grassy areas and winding roads, with a blue strip along the left.',
    buildings: [
      ['西北藍色板樓', 23, 34, 19, 14, 22, '#347bb4', 'slab'],
      ['西南藍色板樓', 22, 73, 11, 20, 25, '#26639e', 'slab'],
      ['中央深色高塔', 55, 32, 12, 14, 34, '#40464e', 'slender'],
      ['東北深色雙塔', 78, 32, 18, 17, 27, '#444346', 'twin'],
      ['深色階梯塔', 60, 69, 10, 15, 29, '#3b3f48', 'cap'],
      ['東南藍色雙塔', 80, 71, 17, 19, 29, '#2a73b5', 'twin'],
    ],
    plots: [
      [23, 31, 21, 21, '#71bdd4'], [19, 70, 16, 25, '#eb984f'], [55, 31, 19, 24, '#6794c1'],
      [78, 31, 23, 26, '#d78aaa'], [60, 69, 15, 22, '#766590'], [80, 71, 22, 28, '#6cb4d1'],
    ],
    plotUses: ['residential', 'other', 'residential', 'mall', 'commercial', 'residential'],
    parks: [[[37, 26], [45, 26], [47, 48], [72, 46], [74, 54], [49, 59], [39, 53]], [[34, 72], [46, 68], [49, 81], [32, 84]], [[89, 22], [96, 19], [91, 35], [89, 40]]],
    water: [[[3, 17], [8, 18], [10, 62], [4, 68]]],
    roads: [
      [6.7, [[6, 91], [87, 91], [93, 58], [96, 16], [9, 16]]],
      [6.6, [[34, 16], [34, 48], [28, 51], [30, 92]]], [5.3, [[34, 50], [44, 57], [49, 65], [49, 91]]],
    ],
    crossings: [[32, 57, 'z'], [48, 91, 'x'], [76, 91, 'x']], start: [34, 85, 0.1],
  },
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
