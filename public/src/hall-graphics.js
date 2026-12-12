import { chapters, records, studentCount } from './making.js';
import { assembly, className, exhibits, groupLabel, groupLabelEn, landUses, planFeatures, SIZE } from './exhibits.js';
import { local } from './language.js';
import { buildingExample, layoutExample, processSteps } from './process-steps.js';

const font = '"Microsoft JhengHei", "PingFang TC", "Noto Sans HK", sans-serif';
const plotColour = Object.fromEntries(landUses.map(item => [item.id, item.colour]));
const featureColour = Object.fromEntries(planFeatures.map(item => [item.id, item.colour]));
const tableGroup = exhibit => local(groupLabel(exhibit), groupLabelEn(exhibit));
const featured = exhibits.find(item => item.className === '2D' && item.group === 4) ?? exhibits.find(item => item.group === 4) ?? exhibits[0];
const processImages = [
  new URL(`../photos/${featured.id}-model.webp`, import.meta.url).href,
  layoutExample,
  new URL('../images/pencil-concepts.webp', import.meta.url).href,
  new URL('../images/yuen-long-satellite.webp', import.meta.url).href,
  buildingExample,
];
export const galleryOffset = processImages.length;
if (assembly) processImages.push(...records.map(item => item.src));
let processPhotos;

export function prepareProcessBoard() {
  processPhotos ??= Promise.all(processImages.map(async src => {
    const image = new Image();
    image.src = src;
    try {
      await image.decode();
      return image;
    } catch {
      return null;
    }
  }));
  return processPhotos;
}

function label(ctx, text, x, y, size, color, weight = 500, maxWidth) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
}

function path(ctx, vertices, finish) {
  ctx.beginPath();
  vertices.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  if (finish === 'fill') ctx.closePath();
  ctx[finish]();
}

function grid(ctx, width, height, spacing) {
  ctx.strokeStyle = '#748e9f30';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += spacing) path(ctx, [[x, 0], [x, height]], 'stroke');
  for (let y = 0; y <= height; y += spacing) path(ctx, [[0, y], [width, y]], 'stroke');
}

export function drawPlan(ctx, exhibit, width, height) {
  ctx.fillStyle = '#e9eeed';
  ctx.fillRect(0, 0, width, height);
  grid(ctx, width, height, width / 24);
  const edge = width * .025;
  const w = width - edge * 2;
  const h = height - edge * 2;
  const point = ([x, y]) => [edge + x * w / 100, edge + y * h / 100];
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [index, [x, y, plotW, plotD, colour]] of exhibit.plots.entries()) {
    const use = exhibit.plotUses[index];
    const [left, top] = point([x - plotW / 2, y - plotD / 2]);
    ctx.fillStyle = use ? plotColour[use] : colour;
    ctx.fillRect(left, top, plotW * w / 100, plotD * h / 100);
    if (!use) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, plotW * w / 100, plotD * h / 100);
      ctx.clip();
      ctx.strokeStyle = '#0d283bb3';
      ctx.lineWidth = Math.max(1, w / 360);
      for (let x0 = left - h; x0 < left + plotW * w / 100; x0 += w / 91) {
        path(ctx, [[x0, top], [x0 + h, top + h]], 'stroke');
      }
      ctx.restore();
    }
  }
  for (const [shapes, color] of [[exhibit.parks, plotColour.green], [exhibit.water ?? [], featureColour.water]]) {
    ctx.fillStyle = color;
    for (const polygon of shapes) path(ctx, polygon.map(point), 'fill');
  }
  for (const [roadWidth, vertices] of exhibit.roads) {
    const points = vertices.map(point);
    ctx.strokeStyle = '#a2aeb4';
    ctx.lineWidth = Math.max(2, roadWidth * w / SIZE.width);
    path(ctx, points, 'stroke');
    ctx.strokeStyle = featureColour.road;
    ctx.lineWidth *= .72;
    path(ctx, points, 'stroke');
    ctx.strokeStyle = '#8396a1';
    ctx.lineWidth = Math.max(.9, w / 310);
    ctx.setLineDash([w / 105, w / 83]);
    path(ctx, points, 'stroke');
    ctx.setLineDash([]);
  }
  for (const [, x, y, buildingW, buildingD] of exhibit.buildings) {
    const [left, top] = point([x - buildingW / 2, y - buildingD / 2]);
    ctx.fillStyle = '#263b5040';
    ctx.fillRect(left, top, buildingW * w / 100, buildingD * h / 100);
    ctx.strokeStyle = '#4b606d';
    ctx.lineWidth = Math.max(1.2, w / 385);
    ctx.strokeRect(left + 2, top + 2, buildingW * w / 100 - 4, buildingD * h / 100 - 4);
  }
  ctx.strokeStyle = '#92a7af';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(edge, edge, w, h);
}

function drawNorth(ctx, x, y, size) {
  ctx.textAlign = 'center';
  label(ctx, 'N', x, y - size * .66, size * .66, '#3b5868', 800);
  ctx.textAlign = 'start';
  ctx.fillStyle = '#648b9d';
  path(ctx, [[x, y - size * .47], [x - size * .24, y + size * .36], [x, y + size * .19], [x + size * .24, y + size * .36]], 'fill');
}

function frame(ctx, width, height) {
  const paper = ctx.createLinearGradient(0, 0, width, height);
  paper.addColorStop(0, '#faf9f4');
  paper.addColorStop(1, '#f0f2ef');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#a8b5b987';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, width - 32, height - 32);
}

export function studioTitle(ctx, satellite) {
  frame(ctx, 1280, 440);
  ctx.fillStyle = '#648b9d';
  ctx.fillRect(57, 84, 78, 6);
  label(ctx, local('地理 × DT & STEAM', 'Geography × DT & STEAM'), 55, 140, 35, '#446c7e', 750, 582);
  label(ctx, local('元朗社區設計', 'Yuen Long Community Design'), 50, 239, local(83, 51), '#233741', 800, 587);
  label(ctx, local('由街區平面圖到立體模型', 'From Site Plans to 3D Models'), 55, 303, 37, '#465e69', 600, 582);
  label(ctx, assembly ? local("中二聯展 · 2A–2D", "Form 2 Exhibition · 2A–2D") : local(`${className} 班作品展`, `Class ${className} Exhibition`), 55, 358, 28, '#446c7e');

  ctx.fillStyle = '#b9cbd3';
  ctx.fillRect(656, 48, 2, 345);
  const mapX = 695;
  const mapWidth = 525;
  label(ctx, local('元朗市實地考察', 'Yuen Long Field Study'), mapX, 78, 35, '#233741', 800, mapWidth);
  if (satellite) {
    const mapHeight = mapWidth * satellite.naturalHeight / satellite.naturalWidth;
    ctx.drawImage(satellite, mapX, 96, mapWidth, mapHeight);
    label(ctx, local('元朗市中心衛星圖 · 教育路一帶', 'Central Yuen Long satellite view · Kau Yuk Road area'), mapX, 365, 19, '#4c636f', 600, mapWidth);
  }
  const lines = local(
    ['同學記錄道路、樓宇及公共空間的分佈，', '用實地觀察所得的數據作為參考，再重新規劃社區。'],
    ['Students surveyed streets, buildings and public spaces.', 'They used the field data to redesign the neighbourhood.']
  );
  lines.forEach((line, i) => label(ctx, line, mapX, 392 + i * 24, 20, '#465e69', 500, mapWidth));
}

export function geographyBoard(ctx) {
  const exhibit = featured;
  frame(ctx, 960, 560);
  label(ctx, local('地理', 'Geography'), 39, 68, 44, '#446c7e', 800);
  label(ctx, local('道路同土地用途', 'Roads and land use'), 39, 122, 41, '#233741', 760);
  ctx.save();
  ctx.translate(40, 150);
  drawPlan(ctx, exhibit, 655, 349);
  ctx.restore();
  drawNorth(ctx, 865, 151, 33);
  for (const [i, item] of landUses.entries()) {
    ctx.fillStyle = item.colour;
    ctx.fillRect(725, 190 + i * 40, 18, 14);
    label(ctx, local(item.zh, item.en), 756, 204 + i * 40, local(26, 22), '#344c58', 500, 171);
  }
  label(ctx, local(`${groupLabel(exhibit)} 布局示意`, `${groupLabelEn(exhibit)} site plan`), 42, 530, 23, '#4c636f');
}

export function steamBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, 'STEAM', 40, 68, 40, '#446c7e', 800);
  label(ctx, local('平面、立面同模型', 'Plan, Elevation and Model'), 40, 121, 41, '#233741', 760);
  ctx.save();
  ctx.translate(41, 175);
  drawPlan(ctx, exhibits[1] ?? exhibits[0], 250, 159);
  ctx.restore();
  ctx.save();
  ctx.translate(356, 162);
  grid(ctx, 240, 189, 18);
  ctx.strokeStyle = '#597988';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(25, 71, 117, 90);
  ctx.strokeRect(152, 26, 62, 135);
  for (let storey = 50; storey < 160; storey += 20) path(ctx, [[155, storey], [212, storey]], 'stroke');
  for (let storey = 90; storey < 160; storey += 20) path(ctx, [[28, storey], [139, storey]], 'stroke');
  ctx.strokeStyle = '#e6ad75';
  path(ctx, [[4, 71], [4, 161], [226, 161]], 'stroke');
  ctx.restore();
  ctx.save();
  ctx.translate(656, 167);
  ctx.fillStyle = '#457f91';
  path(ctx, [[0, 134], [102, 95], [249, 132], [149, 180]], 'fill');
  ctx.fillStyle = '#98d1df';
  path(ctx, [[63, 50], [107, 35], [149, 52], [99, 70]], 'fill');
  ctx.fillStyle = '#669caf';
  path(ctx, [[99, 70], [149, 52], [149, 120], [99, 140]], 'fill');
  ctx.fillStyle = '#b7deea';
  path(ctx, [[63, 50], [99, 70], [99, 140], [63, 117]], 'fill');
  ctx.fillStyle = '#dba879';
  path(ctx, [[151, 12], [184, 0], [208, 13], [179, 27], [179, 117], [151, 102]], 'fill');
  ctx.fillStyle = '#ac7956';
  path(ctx, [[179, 27], [208, 13], [208, 101], [179, 117]], 'fill');
  ctx.restore();
  for (const [title, copy, x] of [
    [local('平面', 'Plan'), local('規劃道路同建築分佈', 'Lay out roads and buildings'), 40],
    [local('立面', 'Elevation'), local('比較高度、比例同外形', 'Compare height and form'), 355],
    [local('模型', 'Model'), local('用 3D 打印組成街區', 'Build the 3D-printed model'), 655],
  ]) {
    label(ctx, title, x, 408, 34, '#233741', 750);
    label(ctx, copy, x, 453, 23, '#465e69', 500, 267);
  }
  label(ctx, local('圖示用於比較布局同體量', 'The diagrams compare layout and building massing.'), 42, 530, 23, '#4c636f');
}

export function floorCompass(ctx) {
  ctx.strokeStyle = '#557684a8';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(192, 192, 142, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(192, 192, 167, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 32; i += 1) {
    const angle = i * Math.PI / 16;
    const point = r => [192 + r * Math.cos(angle), 192 + r * Math.sin(angle)];
    path(ctx, [point(147), point(i % 4 === 0 ? 163 : 155)], 'stroke');
  }
  ctx.fillStyle = '#658692c7';
  path(ctx, [[192, 96], [164, 236], [192, 221], [220, 236]], 'fill');
  ctx.textAlign = 'center';
  label(ctx, 'N', 192, 78, 33, '#526a74', 800);
  label(ctx, local('北', 'North'), 192, 297, 27, '#58717c', 700);
  ctx.textAlign = 'start';
}

export function comparisonBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, local('作品布局比較', 'Comparing Site Plans'), 43, 73, 46, '#233741', 800);
  label(ctx, local('道路同各色地皮用途', 'Roads and land-use colours'), 45, 111, 24, '#465e69');
  for (const [i, exhibit] of exhibits.slice(0, 4).entries()) {
    const x = 43 + (i % 2) * 443;
    const y = 134 + Math.floor(i / 2) * 197;
    ctx.save();
    ctx.translate(x, y);
    drawPlan(ctx, exhibit, 390, 149);
    ctx.restore();
    label(ctx, tableGroup(exhibit), x, y + 177, 25, '#344c58', 700, 390);
  }
}

export function heightsBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, local('建築高度比較', 'Comparing Building Heights'), 43, 73, 46, '#233741', 800);
  label(ctx, local('相對高度按作品相重建', 'Relative heights are estimated from photos of the models.'), 45, 111, 24, '#465e69');
  const highest = Math.max(...exhibits.flatMap(item => item.buildings.map(building => building[5])));
  for (const [i, exhibit] of exhibits.slice(0, 4).entries()) {
    const x = 46 + i * 223;
    const base = 469;
    const spacing = Math.min(31, 169 / exhibit.buildings.length);
    label(ctx, tableGroup(exhibit), x, 509, 24, '#344c58', 700, 173);
    ctx.strokeStyle = '#829da8';
    ctx.lineWidth = 2;
    path(ctx, [[x, base], [x + 173, base]], 'stroke');
    exhibit.buildings.forEach((building, index) => {
      const h = 293 * building[5] / highest;
      const left = x + 4 + spacing * index;
      ctx.fillStyle = building[6];
      ctx.fillRect(left, base - h, spacing * .76, h);
      ctx.strokeStyle = '#627f8b93';
      ctx.strokeRect(left, base - h, spacing * .76, h);
    });
  }
}

export function processBoard(ctx, [model, digital, sketch, , building] = []) {
  frame(ctx, 1440, 560);
  label(ctx, local('製作流程', 'Design Process'), 46, 81, 52, '#233741', 800);
  label(ctx, local('由草稿到實體模型', 'From sketch to physical model'), 49, 128, 30, '#4c636f');
  const palette = ['#547181', '#34858c', '#9c694c', '#648561'];
  processSteps.forEach(([zhTitle, enTitle, zhBody, enBody], i) => {
    const x = 46 + i * 342;
    const y = 171;
    const imageW = 303;
    const imageH = 158;
    ctx.fillStyle = '#e9eeed';
    ctx.fillRect(x, y, imageW, imageH);
    if (i === 0 && sketch) {
      ctx.drawImage(sketch, x, y, imageW, imageH);
      label(ctx, local('鉛筆構思示意圖', 'Illustrative concept sketch'), x + 6, y + imageH - 8, 15, '#233741', 700, imageW - 12);
    } else if (i === 1 && digital) {
      // The design canvas is the relevant portion of the supplied editor screenshot.
      ctx.drawImage(digital, 490, 342, 895, 468, x, y, imageW, imageH);
    } else if (i === 2 && building) {
      ctx.drawImage(building, 100, 60, 1640, 855, x, y, imageW, imageH);
    } else if (i === 3 && model) {
      const sourceHeight = model.width * imageH / imageW;
      ctx.drawImage(model, 0, (model.height - sourceHeight) / 2, model.width, sourceHeight, x, y, imageW, imageH);
    } else {
      ctx.save();
      ctx.translate(x, y);
      if (i === 0 || i === 1) {
        drawPlan(ctx, featured, imageW, imageH);
      } else {
        grid(ctx, imageW, imageH, 16);
        ctx.fillStyle = '#92b3bf';
        path(ctx, [[40, 110], [143, 70], [266, 105], [163, 147]], 'fill');
        for (const [px, py, h, front, side] of [[103, 110, 69, '#6896b0', '#527483'], [172, 111, 88, '#c8819b', '#a16277']]) {
          ctx.fillStyle = front;
          path(ctx, [[px, py - h], [px + 37, py - h + 11], [px + 37, py + 11], [px, py]], 'fill');
          ctx.fillStyle = side;
          path(ctx, [[px + 37, py - h + 11], [px + 62, py - h], [px + 62, py], [px + 37, py + 11]], 'fill');
        }
      }
      ctx.restore();
    }
    label(ctx, String(i + 1).padStart(2, '0'), x, 383, 38, palette[i], 800);
    label(ctx, local(zhTitle, enTitle), x, 428, 30, '#233741', 760, imageW);
    const words = local([...zhBody], enBody.split(' '));
    const separator = local('', ' ');
    let line = '';
    let baseline = 464;
    ctx.font = `500 22px ${font}`;
    for (const word of words) {
      const next = line ? line + separator + word : word;
      if (ctx.measureText(next).width > imageW && line) {
        label(ctx, line, x, baseline, 22, '#465e69');
        line = word;
        baseline += 24;
      } else line = next;
    }
    if (line) label(ctx, line, x, baseline, 22, '#465e69');
  });
}

export function tableLabel(ctx, exhibit) {
  ctx.fillStyle = '#f4f5f0';
  ctx.fillRect(0, 0, 768, 256);
  ctx.fillStyle = exhibit.accent;
  ctx.fillRect(0, 0, 18, 256);
  label(ctx, tableGroup(exhibit), 43, 115, 68, '#304856', 800, 684);
  label(ctx, local(exhibit.title, exhibit.titleEn), 44, 190, 37, '#4c6571', 580, 683);
}

export function galleryPrint(ctx, chapter, images, side) {
  const ink = '#143849';
  ctx.fillStyle = '#fcfbf7';
  ctx.fillRect(0, 0, 1200, 800);
  label(ctx, '0' + (chapter + 1), 38, 102, 79, '#147a8b', 800);
  label(ctx, chapters[chapter], 185, 100, 65, ink, 800, 960);
  const start = side ? studentCount + chapter * 2 : chapter * 6;
  const slots = side ? [[36,145,552,490],[612,145,552,490]] :
    Array.from({length: 6}, (_, j) => [36 + j % 3 * 381, 137 + Math.floor(j / 3) * 282, 366, 273]);
  slots.forEach(([x,y,w,h], j) => {
    const photo = images[galleryOffset + start + j];
    ctx.fillStyle = '#e8edec';
    ctx.fillRect(x,y,w,h);
    if (!photo) return;
    const scale = Math.min(w/photo.width,h/photo.height);
    const dw = scale*photo.width, dh = scale*photo.height;
    ctx.drawImage(photo,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
  });
  if (side) {
    for (let i=0;i<2;i++) label(ctx, records[start+i].caption, 36+576*i, 719, 31, ink, 600, 550);
  } else {
    label(ctx, local('點選相片放大查看', 'Select a photograph to enlarge'), 36, 759, 32, ink, 600);
  }
}
