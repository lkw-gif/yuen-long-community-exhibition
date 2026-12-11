import { exhibits, groupLabel, groupLabelEn, landUses, photo, planFeatures } from './exhibits.js';
import { local } from './language.js';
import { mountFullscreen } from './fullscreen.js';

const get = id => document.getElementById(id);
const viewport = get('viewport');
const stage = get('stage');
const photoDialog = get('photo-dialog');
const helpDialog = get('help-dialog');
const controlsText = get('controls-text');
const keyboardControls = controlsText.innerHTML;
const touch = matchMedia('(pointer: coarse)');
const buttons = [];
let viewer;
let street = -1;
let selection = -1;
let near = -1;
let available = false;
let view = 'walk';
let analysis = false;
let animateStreet = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let returnTarget;
let imageView = 'model';
let angle = 1;

const groupText = exhibit => local(groupLabel(exhibit), groupLabelEn(exhibit));
const titleText = exhibit => local(exhibit.title, exhibit.titleEn);
// Both dialogs and scene announcements remain in the fullscreen surface.
stage.append(photoDialog, get('announcer'));
mountFullscreen(stage, get('fullscreen-toggle'), get('fullscreen-label'), [
  ...document.querySelectorAll('.site-bar, .intro, .catalogue, .site-foot'),
]);

for (const [element, zh, en] of [
  [document.querySelector('.header-actions'), '語言及操作', 'Language and controls'],
  [document.querySelector('.stage-actions'), '視角設定', 'View controls'],
  [viewport, '互動 3D 場景', 'Interactive 3D scene'],
  [get('touch-controls'), '方向控制', 'Direction controls'],
  [get('plan-feature-items'), '地圖符號', 'Map features'],
  [get('reset'), '返回起點', 'Return to start'],
  [photoDialog.querySelector('.photo-views'), '作品圖片', 'Project images'],
  [photoDialog.querySelector('[data-dismiss]'), '關閉相片', 'Close photos'],
  [helpDialog.querySelector('[data-dismiss]'), '關閉操作說明', 'Close controls'],
  ...[['forward', '向前', 'Forward'], ['left', '向左', 'Left'], ['back', '向後', 'Back'], ['right', '向右', 'Right']]
    .map(([key, zh, en]) => [get('touch-controls').querySelector(`[data-drive="${key}"]`), zh, en]),
]) element.setAttribute('aria-label', local(zh, en));
get('reset').title = local('返回起點', 'Return to start');
get('follow-view').title = local('第三人稱步行', 'Third-person walking');

for (const [id, entries] of [['land-use-items', landUses], ['plan-feature-items', planFeatures]]) {
  for (const entry of entries) {
    const item = document.createElement('li');
    const sample = document.createElement('i');
    sample.setAttribute('aria-hidden', 'true');
    sample.style.setProperty('--swatch', entry.colour);
    item.append(sample, local(entry.zh, entry.en));
    get(id).append(item);
  }
}

for (const [index, exhibit] of exhibits.entries()) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'exhibit';
  button.style.setProperty('--accent', exhibit.accent);
  const thumb = document.createElement('img');
  thumb.src = photo(exhibit, 'thumb');
  thumb.alt = '';
  thumb.decoding = 'async';
  const description = document.createElement('span');
  description.className = 'card-text';
  const label = document.createElement('span');
  label.textContent = groupText(exhibit);
  const title = document.createElement('strong');
  title.textContent = titleText(exhibit);
  description.append(label, title);
  button.append(thumb, description);
  item.append(button);
  get('exhibits').append(item);
  buttons.push(button);
  button.addEventListener('click', () => {
    if (available && street === -1) {
      viewer.focusTable(index);
      setView(view === 'follow' ? 'follow' : 'walk');
    }
    openPhoto(index, button);
  });
}

function announce(message) {
  get('announcer').textContent = message;
}

function update() {
  const active = exhibits[street];
  const overhead = view === 'overview';
  get('catalogue-count').textContent = local(`${exhibits.length} 組`, `${exhibits.length} groups`);
  stage.dataset.scene = active ? 'street' : 'hall';
  get('scene-title').textContent = active ? `${groupText(active)} · ${titleText(active)}` : local('2D 虛擬展館', 'Class 2D Virtual Gallery');
  get('orientation').hidden = !available;
  get('scene-links').hidden = !active || !available;
  get('return-hall').hidden = !active;
  get('current-photos').hidden = !active;
  get('drive-view').hidden = !active;
  get('analysis-view').hidden = !!active;
  get('analysis-view').disabled = !available;
  get('analysis-view').setAttribute('aria-pressed', String(analysis));
  get('analysis-legend').hidden = !available || !!active || !analysis;
  get('traffic-toggle').hidden = !active;
  get('traffic-toggle').setAttribute('aria-pressed', String(animateStreet));
  get('touch-controls').hidden = !available || overhead || !touch.matches;
  get('scene-mode').textContent = !available ? local('相片參觀', 'Photos') : view === 'drive' ? local('街道駕駛', 'Driving') :
    active ? local('社區街景', 'Streetscape') : analysis ? local('地理分析', 'Site plans') : local('展館', 'Gallery');
  get('enter-street').disabled = !available;
  get('enter-street').textContent = active && street === selection ? local('繼續參觀', 'Continue exploring') : local('走入社區', 'Enter neighbourhood');
  if (!available) controlsText.textContent = local('作品相及平面布局', 'Project photos and plans');
  else if (overhead) controlsText.textContent = local('拖曳或用 Q、E 轉動俯瞰角度', 'Drag or use Q and E to orbit');
  else if (view === 'drive') controlsText.textContent = touch.matches ? local('上下控車 · 左右轉軚', 'Up/down to move · Left/right to steer') :
    local('W／S 向前或倒車 · A／D 轉軚', 'W/S to move · A/D to steer');
  else if (touch.matches) controlsText.textContent = local('方向掣移動 · 拖曳轉向', 'Use arrows to move · Drag to look');
  else controlsText.innerHTML = keyboardControls;
  for (const id of ['walk-view', 'follow-view', 'drive-view', 'overview', 'reset']) get(id).disabled = !available;
  for (const [id, mode] of [['walk-view', 'walk'], ['follow-view', 'follow'], ['drive-view', 'drive'], ['overview', 'overview']]) {
    get(id).setAttribute('aria-pressed', String(view === mode));
  }
  get('nearby').hidden = near < 0 || !available || overhead || !!active || photoDialog.open || helpDialog.open;
  if (near >= 0) get('nearby').textContent = local(`睇 ${groupText(exhibits[near])} 作品`, `View Group ${exhibits[near].group} project`);
  buttons.forEach((button, index) => { button.dataset.active = String(index === (street >= 0 ? street : selection)); });
}

function setView(mode) {
  if (!available) return;
  view = mode;
  viewer.setView(mode);
  update();
}

function setPhotoView(view) {
  imageView = view;
  const exhibit = exhibits[selection];
  const image = get('exhibit-image');
  image.alt = view === 'model' ? angle === 1 ? local(exhibit.alt, exhibit.altEn) :
    local(`${groupText(exhibit)}模型作品，第 ${angle} 個拍攝角度。`, `Group ${exhibit.group} model, photo angle ${angle}.`) :
    local(`${groupText(exhibit)}作品原相俯視圖。`, `Original overhead photo of Group ${exhibit.group}'s model.`);
  image.src = photo(exhibit, view, angle);
  get('model-image').setAttribute('aria-pressed', String(view === 'model'));
  get('plan-image').setAttribute('aria-pressed', String(view === 'plan'));
  get('photo-source').textContent = view === 'model' ? local('2D 班學生作品', 'Class 2D student work') : local('原相俯視圖', 'Original overhead photo');
  get('photo-navigation').hidden = view !== 'model' || exhibit.photoCount < 2;
  get('photo-position').textContent = local(`第 ${angle} 張／共 ${exhibit.photoCount} 張`, `Photo ${angle} of ${exhibit.photoCount}`);
}

function changeAngle(delta) {
  if (imageView !== 'model') return;
  const count = exhibits[selection].photoCount;
  angle = (angle - 1 + delta + count) % count + 1;
  setPhotoView('model');
}

function openPhoto(index, opener = viewport) {
  if (index < 0) return;
  selection = index;
  angle = 1;
  returnTarget = opener;
  viewer?.resetInput();
  const exhibit = exhibits[index];
  get('photo-group').textContent = groupText(exhibit);
  get('photo-title').textContent = titleText(exhibit);
  get('exhibit-summary').textContent = local(exhibit.summary, exhibit.summaryEn);
  setPhotoView('model');
  photoDialog.showModal();
  update();
}

function fail3D() {
  available = false;
  viewport.dataset.ready = 'false';
  get('loading').hidden = true;
  get('no-webgl').hidden = false;
  street = -1;
  near = -1;
  view = 'walk';
  update();
}

async function init() {
  viewer?.destroy();
  viewer = undefined;
  get('loading').hidden = false;
  get('no-webgl').hidden = true;
  try {
    const { createViewer } = await import('./viewer.js');
    viewer = createViewer(viewport, {
      select: index => openPhoto(index),
      nearby: index => { near = index; update(); },
      heading: radians => { get('needle').style.transform = `rotate(${-radians}rad)`; },
      fail: fail3D,
    });
    available = true;
    viewer.setTraffic(animateStreet);
    viewer.setAnalysis(analysis);
    viewport.dataset.ready = 'true';
    get('loading').hidden = true;
    update();
  } catch (error) {
    console.warn(local('3D 展館載入失敗', 'The 3D gallery could not load'), error);
    fail3D();
  }
}

get('enter-street').addEventListener('click', () => {
  if (!available || selection < 0) return;
  if (selection !== street) {
    viewer.load(exhibits[selection]);
    street = selection;
    near = -1;
    setView(view === 'follow' || view === 'drive' ? 'follow' : 'walk');
    announce(local(`已進入${groupText(exhibits[street])}社區`, `Entered Group ${exhibits[street].group}'s neighbourhood.`));
  }
  returnTarget = viewport;
  photoDialog.close();
  update();
});

get('return-hall').addEventListener('click', () => {
  const group = street;
  viewer.load();
  viewer.focusTable(group);
  selection = group;
  street = -1;
  near = -1;
  setView(view === 'follow' || view === 'drive' ? 'follow' : 'walk');
  viewport.focus({ preventScroll: true });
  announce(local(`已返回${groupText(exhibits[group])}展枱`, `Returned to Group ${exhibits[group].group}'s table.`));
});

get('nearby').addEventListener('click', () => openPhoto(near));
get('current-photos').addEventListener('click', event => openPhoto(street, event.currentTarget));
for (const [id, mode] of [['walk-view', 'walk'], ['follow-view', 'follow'], ['drive-view', 'drive'], ['overview', 'overview']]) {
  get(id).addEventListener('click', () => {
    setView(mode);
    viewport.focus({ preventScroll: true });
  });
}
get('analysis-view').addEventListener('click', () => {
  analysis = !analysis;
  viewer.setAnalysis(analysis);
  if (analysis) setView('overview');
  else update();
  announce(analysis ? local('展枱已顯示土地用途同道路布局', 'Tables now show land uses and street layouts.') :
    local('展枱已顯示立體模型', 'Tables now show the 3D models.'));
});
get('traffic-toggle').addEventListener('click', () => {
  animateStreet = !animateStreet;
  viewer.setTraffic(animateStreet);
  update();
  announce(animateStreet ? local('街道動態已開啟', 'Street activity resumed.') : local('已暫停街道動態', 'Street activity paused.'));
});
get('reset').addEventListener('click', () => {
  const mode = view === 'overview' ? 'walk' : view;
  viewer.reset();
  setView(mode);
  viewport.focus({ preventScroll: true });
  announce(local('已返回起點', 'Returned to the start.'));
});
get('retry').addEventListener('click', init);
get('model-image').addEventListener('click', () => setPhotoView('model'));
get('plan-image').addEventListener('click', () => setPhotoView('plan'));
get('previous-photo').addEventListener('click', () => changeAngle(-1));
get('next-photo').addEventListener('click', () => changeAngle(1));
get('exhibit-image').addEventListener('error', () => {
  if (imageView === 'plan') setPhotoView('model');
  else announce(local('相片暫時載入唔到', 'The photo could not load.'));
});
get('help-open').addEventListener('click', () => {
  viewer?.resetInput();
  helpDialog.showModal();
  update();
});
touch.addEventListener('change', update);

for (const dialog of [photoDialog, helpDialog]) {
  dialog.querySelector('[data-dismiss]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const target = dialog === photoDialog ? returnTarget : get('help-open');
    target?.focus({ preventScroll: true });
    update();
  });
}

for (const button of get('touch-controls').querySelectorAll('button')) {
  const direction = button.dataset.drive;
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    viewer?.drive(event.pointerId, direction);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => viewer?.drive(event.pointerId));
  }
  button.addEventListener('click', event => { if (!event.detail) viewer?.nudge(direction); });
}

update();
init();
