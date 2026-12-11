import { exhibits, groupLabel, groupLabelEn, landUses, planFeatures, SIZE } from './exhibits.js';
import { local } from './language.js';

const font = '"Microsoft JhengHei", "PingFang TC", "Noto Sans HK", sans-serif';
const plotColour = Object.fromEntries(landUses.map(item => [item.id, item.colour]));
const featureColour = Object.fromEntries(planFeatures.map(item => [item.id, item.colour]));
const tableGroup = exhibit => local(groupLabel(exhibit), groupLabelEn(exhibit));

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
  ctx.strokeStyle = '#70aec032';
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += spacing) path(ctx, [[x, 0], [x, height]], 'stroke');
  for (let y = 0; y <= height; y += spacing) path(ctx, [[0, y], [width, y]], 'stroke');
}

export function drawPlan(ctx, exhibit, width, height) {
  ctx.fillStyle = '#112739';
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
    ctx.strokeStyle = featureColour.road;
    ctx.lineWidth = Math.max(2, roadWidth * w / SIZE.width);
    path(ctx, points, 'stroke');
    ctx.strokeStyle = '#4e6a7e';
    ctx.lineWidth *= .72;
    path(ctx, points, 'stroke');
    ctx.strokeStyle = featureColour.road;
    ctx.lineWidth = Math.max(.9, w / 310);
    ctx.setLineDash([w / 105, w / 83]);
    path(ctx, points, 'stroke');
    ctx.setLineDash([]);
  }
  for (const [, x, y, buildingW, buildingD] of exhibit.buildings) {
    const [left, top] = point([x - buildingW / 2, y - buildingD / 2]);
    ctx.fillStyle = '#101f334f';
    ctx.fillRect(left, top, buildingW * w / 100, buildingD * h / 100);
    ctx.strokeStyle = '#f0f4fa';
    ctx.lineWidth = Math.max(1.2, w / 385);
    ctx.strokeRect(left + 2, top + 2, buildingW * w / 100 - 4, buildingD * h / 100 - 4);
  }
  ctx.strokeStyle = '#80bdd1';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(edge, edge, w, h);
}

function drawNorth(ctx, x, y, size) {
  ctx.textAlign = 'center';
  label(ctx, 'N', x, y - size * .66, size * .66, '#a9deee', 800);
  ctx.textAlign = 'start';
  ctx.fillStyle = '#8cdbed';
  path(ctx, [[x, y - size * .47], [x - size * .24, y + size * .36], [x, y + size * .19], [x + size * .24, y + size * .36]], 'fill');
}

function frame(ctx, width, height) {
  const glow = ctx.createLinearGradient(0, 0, width, height);
  glow.addColorStop(0, '#173246');
  glow.addColorStop(1, '#0c1c2b');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  grid(ctx, width, height, 32);
  ctx.strokeStyle = '#7ac3d779';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, width - 32, height - 32);
}

export function studioTitle(ctx) {
  frame(ctx, 1280, 440);
  ctx.fillStyle = '#92d9ef';
  ctx.fillRect(57, 75, 78, 6);
  label(ctx, local('地理 × DT & STEAM', 'Geography × DT & STEAM'), 55, 138, 38, '#a9d9e6', 750, 610);
  label(ctx, local('元朗社區設計', 'Yuen Long Community Design'), 50, 248, local(92, 55), '#f0f6f9', 800, 632);
  label(ctx, local('由街區平面圖到立體模型', 'From Site Plans to 3D Models'), 55, 320, 41, '#c5dbe6', 600, 610);
  label(ctx, local('2D 班作品展', 'Class 2D Exhibition'), 55, 374, 29, '#9bd4e6');
  ctx.save();
  ctx.translate(715, 71);
  drawPlan(ctx, exhibits[0], 495, 269);
  ctx.restore();
  drawNorth(ctx, 1177, 110, 39);
  label(ctx, local('第 1 組布局示意', 'Group 1 site plan'), 720, 381, 24, '#c6e2ee');
}

export function geographyBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, local('地理', 'Geography'), 39, 68, 44, '#98d9ee', 800);
  label(ctx, local('道路同土地用途', 'Roads and land use'), 39, 122, 41, '#ecf6f9', 760);
  ctx.save();
  ctx.translate(40, 150);
  drawPlan(ctx, exhibits[2], 655, 349);
  ctx.restore();
  drawNorth(ctx, 865, 151, 33);
  for (const [i, item] of landUses.entries()) {
    ctx.fillStyle = item.colour;
    ctx.fillRect(725, 190 + i * 40, 18, 14);
    label(ctx, local(item.zh, item.en), 756, 204 + i * 40, local(26, 22), '#e3edf3', 500, 171);
  }
  label(ctx, local('第 3 組布局示意', 'Group 3 site plan'), 42, 530, 23, '#a8d0dd');
}

export function steamBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, 'STEAM', 40, 68, 40, '#98d9ee', 800);
  label(ctx, local('平面、立面同模型', 'Plan, Elevation and Model'), 40, 121, 41, '#ecf6f9', 760);
  ctx.save();
  ctx.translate(41, 175);
  drawPlan(ctx, exhibits[1], 250, 159);
  ctx.restore();
  ctx.save();
  ctx.translate(356, 162);
  grid(ctx, 240, 189, 18);
  ctx.strokeStyle = '#93cee0';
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
    label(ctx, title, x, 408, 34, '#eef5f8', 750);
    label(ctx, copy, x, 453, 23, '#bbd3df', 500, 267);
  }
  label(ctx, local('圖示用於比較布局同體量', 'The diagrams compare layout and building massing.'), 42, 530, 23, '#a8d0dd');
}

export function floorCompass(ctx) {
  ctx.strokeStyle = '#a7d9e8bc';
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
  ctx.fillStyle = '#8cdbed';
  path(ctx, [[192, 96], [164, 236], [192, 221], [220, 236]], 'fill');
  ctx.textAlign = 'center';
  label(ctx, 'N', 192, 78, 33, '#d4edf5', 800);
  label(ctx, local('北', 'North'), 192, 297, 27, '#aeccdb', 700);
  ctx.textAlign = 'start';
}

export function comparisonBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, local('四組布局比較', 'Comparing the Four Site Plans'), 43, 73, 46, '#ebf5f9', 800);
  label(ctx, local('道路同各色地皮用途', 'Roads and land-use colours'), 45, 111, 24, '#b4d8e6');
  for (const [i, exhibit] of exhibits.slice(0, 4).entries()) {
    const x = 43 + (i % 2) * 443;
    const y = 134 + Math.floor(i / 2) * 197;
    ctx.save();
    ctx.translate(x, y);
    drawPlan(ctx, exhibit, 390, 149);
    ctx.restore();
    label(ctx, tableGroup(exhibit), x, y + 177, 25, '#d9ecf3', 700, 390);
  }
}

export function heightsBoard(ctx) {
  frame(ctx, 960, 560);
  label(ctx, local('建築高度比較', 'Comparing Building Heights'), 43, 73, 46, '#ebf5f9', 800);
  label(ctx, local('相對高度按作品相重建', 'Relative heights are estimated from photos of the models.'), 45, 111, 24, '#b4d8e6');
  const highest = Math.max(...exhibits.flatMap(item => item.buildings.map(building => building[5])));
  for (const [i, exhibit] of exhibits.slice(0, 4).entries()) {
    const x = 46 + i * 223;
    const base = 469;
    const spacing = Math.min(31, 169 / exhibit.buildings.length);
    label(ctx, tableGroup(exhibit), x, 509, 24, '#d9ecf3', 700, 173);
    ctx.strokeStyle = '#6faec2';
    ctx.lineWidth = 2;
    path(ctx, [[x, base], [x + 173, base]], 'stroke');
    exhibit.buildings.forEach((building, index) => {
      const h = 293 * building[5] / highest;
      const left = x + 4 + spacing * index;
      ctx.fillStyle = building[6];
      ctx.fillRect(left, base - h, spacing * .76, h);
      ctx.strokeStyle = '#dcecf47a';
      ctx.strokeRect(left, base - h, spacing * .76, h);
    });
  }
}

export function tableLabel(ctx, exhibit) {
  ctx.fillStyle = '#113246';
  ctx.fillRect(0, 0, 768, 256);
  ctx.fillStyle = exhibit.accent;
  ctx.fillRect(0, 0, 18, 256);
  label(ctx, tableGroup(exhibit), 43, 115, 68, '#ecf6fa', 800, 684);
  label(ctx, local(exhibit.title, exhibit.titleEn), 44, 190, 37, '#b3dce8', 580, 683);
}
