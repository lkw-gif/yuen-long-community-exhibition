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
let overhead = false;
let returnTarget;
let imageView = 'model';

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
      setView(false);
    }
    openPhoto(index, button);
  });
}

function announce(message) {
  get('announcer').textContent = message;
}

function update() {
  const active = exhibits[street];
  get('catalogue-title').nextElementSibling.textContent = `${exhibits.length} 組`;
  get('scene-title').textContent = active ? `${groupLabel(active)}｜${active.title}` : '2D 虛擬展館';
  get('orientation').hidden = !available;
  get('scene-links').hidden = !active || !available;
  get('return-hall').hidden = !active;
  get('current-photos').hidden = !active;
  get('touch-controls').hidden = !available || overhead || !touch.matches;
  get('scene-mode').textContent = !available ? '相片參觀' : active ? '社區街景' : '展館';
  get('enter-street').disabled = !available;
  get('enter-street').textContent = active && street === selection ? '繼續參觀' : '走入社區';
  if (!available) controlsText.textContent = '作品相及平面布局';
  else if (overhead) controlsText.textContent = '拖曳或用 Q、E 轉動俯瞰角度';
  else if (touch.matches) controlsText.textContent = '方向掣移動 · 拖曳轉向';
  else controlsText.innerHTML = keyboardControls;
  for (const id of ['walk-view', 'overview', 'reset']) get(id).disabled = !available;
  get('walk-view').setAttribute('aria-pressed', String(!overhead));
  get('overview').setAttribute('aria-pressed', String(overhead));
  get('nearby').hidden = near < 0 || !available || overhead || !!active || photoDialog.open || helpDialog.open;
  if (near >= 0) get('nearby').textContent = `睇 ${groupLabel(exhibits[near])} 作品`;
  buttons.forEach((button, index) => { button.dataset.active = String(index === (street >= 0 ? street : selection)); });
}

function setView(isOverhead) {
  if (!available) return;
  overhead = isOverhead;
  viewer.setOverview(overhead);
  update();
}

function setPhotoView(view) {
  imageView = view;
  const exhibit = exhibits[selection];
  const image = get('exhibit-image');
  image.alt = view === 'model' ? exhibit.alt : `${groupLabel(exhibit)} 作品俯視相，可見建築位置、道路同各色地塊。`;
  image.src = photo(exhibit, view);
  get('model-image').setAttribute('aria-pressed', String(view === 'model'));
  get('plan-image').setAttribute('aria-pressed', String(view === 'plan'));
  get('photo-source').textContent = view === 'model' ? '2D 班學生作品' : '由作品俯視相校正';
}

function openPhoto(index, opener = viewport) {
  if (index < 0) return;
  selection = index;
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
  overhead = false;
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
    overhead = false;
    near = -1;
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
  overhead = false;
  near = -1;
  update();
  viewport.focus({ preventScroll: true });
  announce(`已返回${groupLabel(exhibits[group])}展枱`);
});

get('nearby').addEventListener('click', () => openPhoto(near));
get('current-photos').addEventListener('click', event => openPhoto(street, event.currentTarget));
get('walk-view').addEventListener('click', () => setView(false));
get('overview').addEventListener('click', () => setView(true));
get('reset').addEventListener('click', () => {
  viewer.reset();
  overhead = false;
  update();
  viewport.focus({ preventScroll: true });
  announce('已返回起點');
});
get('retry').addEventListener('click', init);
get('model-image').addEventListener('click', () => setPhotoView('model'));
get('plan-image').addEventListener('click', () => setPhotoView('plan'));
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
