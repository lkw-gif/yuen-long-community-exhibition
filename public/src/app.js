import { exhibits, groupLabel, photo } from './exhibits.js';

const get = id => document.getElementById(id);
const viewport = get('viewport');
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
  label.textContent = groupLabel(exhibit);
  const title = document.createElement('strong');
  title.textContent = exhibit.title;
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
  get('catalogue-title').nextElementSibling.textContent = `${exhibits.length} 組`;
  get('stage').dataset.scene = active ? 'street' : 'hall';
  get('scene-title').textContent = active ? `${groupLabel(active)}｜${active.title}` : '2D 虛擬展館';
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
  get('scene-mode').textContent = !available ? '相片參觀' : view === 'drive' ? '街道駕駛' : active ? '社區街景' : analysis ? '地理分析' : '展館';
  get('enter-street').disabled = !available;
  get('enter-street').textContent = active && street === selection ? '繼續參觀' : '走入社區';
  if (!available) controlsText.textContent = '作品相及平面布局';
  else if (overhead) controlsText.textContent = '拖曳或用 Q、E 轉動俯瞰角度';
  else if (view === 'drive') controlsText.textContent = touch.matches ? '上下控車 · 左右轉軚' : 'W／S 向前或倒車 · A／D 轉軚';
  else if (touch.matches) controlsText.textContent = '方向掣移動 · 拖曳轉向';
  else controlsText.innerHTML = keyboardControls;
  for (const id of ['walk-view', 'follow-view', 'drive-view', 'overview', 'reset']) get(id).disabled = !available;
  for (const [id, mode] of [['walk-view', 'walk'], ['follow-view', 'follow'], ['drive-view', 'drive'], ['overview', 'overview']]) {
    get(id).setAttribute('aria-pressed', String(view === mode));
  }
  get('nearby').hidden = near < 0 || !available || overhead || !!active || photoDialog.open || helpDialog.open;
  if (near >= 0) get('nearby').textContent = `睇 ${groupLabel(exhibits[near])} 作品`;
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
  image.alt = view === 'model' ? angle === 1 ? exhibit.alt : `${groupLabel(exhibit)}模型作品，第 ${angle} 個拍攝角度。` : `${groupLabel(exhibit)} 作品原相俯視圖。`;
  image.src = photo(exhibit, view, angle);
  get('model-image').setAttribute('aria-pressed', String(view === 'model'));
  get('plan-image').setAttribute('aria-pressed', String(view === 'plan'));
  get('photo-source').textContent = view === 'model' ? '2D 班學生作品' : '原相俯視圖';
  get('photo-navigation').hidden = view !== 'model' || exhibit.photoCount < 2;
  get('photo-position').textContent = `第 ${angle} 張／共 ${exhibit.photoCount} 張`;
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
  get('photo-group').textContent = groupLabel(exhibit);
  get('photo-title').textContent = exhibit.title;
  get('exhibit-summary').textContent = exhibit.summary;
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
    console.warn('3D 展館載入失敗', error);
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
    announce(`已進入${groupLabel(exhibits[street])}社區`);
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
  announce(`已返回${groupLabel(exhibits[group])}展枱`);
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
  announce(analysis ? '展枱已顯示道路、建築基座、綠地同水域' : '展枱已顯示立體模型');
});
get('traffic-toggle').addEventListener('click', () => {
  animateStreet = !animateStreet;
  viewer.setTraffic(animateStreet);
  update();
  announce(animateStreet ? '街道動態已開啟' : '已暫停街道動態');
});
get('reset').addEventListener('click', () => {
  const mode = view === 'overview' ? 'walk' : view;
  viewer.reset();
  setView(mode);
  viewport.focus({ preventScroll: true });
  announce('已返回起點');
});
get('retry').addEventListener('click', init);
get('model-image').addEventListener('click', () => setPhotoView('model'));
get('plan-image').addEventListener('click', () => setPhotoView('plan'));
get('previous-photo').addEventListener('click', () => changeAngle(-1));
get('next-photo').addEventListener('click', () => changeAngle(1));
get('exhibit-image').addEventListener('error', () => {
  if (imageView === 'plan') setPhotoView('model');
  else announce('相片暫時載入唔到');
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
