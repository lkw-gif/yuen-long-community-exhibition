import { mountParty } from './party.js?v=43';
import { assembly, catalogue, hallClasses, classes, className, exhibits, groupLabel, groupLabelEn, photo } from './exhibits.js?v=43';
import { chapters, records, studentCount } from './making.js';
import { ambience } from './ambience.js';
import { local } from './language.js';
import { mountFullscreen } from './fullscreen.js';
import { processFigures, processSteps } from './process-steps.js';

const get = id => document.getElementById(id);
const classTitle = local(`${className} 班作品展`, `Class ${className} Exhibition`);
const hallTitle = local('學校禮堂', 'School Hall');
const title = assembly ? local('中二聯展 · 2A–2D', 'Form 2 Exhibition · 2A–2D') : classTitle;
get('exhibition-title').textContent = title;
document.title = local('元朗社區設計', 'Yuen Long Community Design') + ' | ' + title;
document.querySelector('meta[name="description"]').content = local(
  `參觀${title}，再行入同學設計嘅元朗街區。`,
  `Explore the ${title} and walk through student-designed neighbourhoods in Yuen Long.`
);
const roomLink = get('room-link');
if (assembly) {
  const links = hallClasses.map(name => {
    const link = document.createElement('a');
    const ready = classes.includes(name);
    link.className = 'text-button class-link';
    link.href = new URL(ready ? `?class=${name}` : `?room=assembly&row=${name}`, location.href).href;
    link.textContent = name;
    link.title = ready ? local(`${name} 班展館`, `Class ${name} gallery`) :
      local(`${name} 班展枱（待展出）`, `Class ${name} tables (awaiting display)`);
    link.setAttribute('aria-label', link.title);
    if (ready) link.classList.add('exhibiting');
    if (!ready && new URLSearchParams(location.search).get('row') === name) link.setAttribute('aria-current', 'page');
    return link;
  });
  roomLink.replaceWith(...links);
} else {
  roomLink.href = new URL('?room=assembly', location.href).href;
  roomLink.textContent = hallTitle;
}
for (const link of document.querySelectorAll('.language-link')) {
  const url = new URL(link.href);
  url.search = location.search;
  link.href = url.href;
}
const selector = get('class-select');
for (const name of classes) selector.add(new Option(name, name));
selector.value = className;
selector.parentElement.hidden = assembly || classes.length < 2;
selector.addEventListener('change', () => {
  const url = new URL(location.href);
  url.searchParams.set('class', selector.value);
  location.assign(url);
});
const viewport = get('viewport');
const stage = get('stage');
const conversation = get('conversation');
const speech = get('speech');
const talk = get('talk');
const neighbours = [
  ['阿朗', 'Long', '我返工會行去車站。你搵唔搵到一條少啲過馬路嘅路線？', 'I walk to the bus stop for work. Can you find a route with fewer road crossings?'],
  ['陳姑娘', 'Ms Chan', '帶住小朋友出街，我會揀闊啲嘅行人路。你覺得邊條最好行？', 'With young children, I prefer wide pavements. Which street would you take?'],
  ['小晴', 'Ching', '放學後我想同朋友玩。你會喺邊度加個遊樂場？', 'I want to play with friends after school. Where would you add a playground?'],
  ['阿健', 'Kin', '我鍾意晨跑。你可唔可以沿住綠地設計一條跑步路線？', 'I run in the morning. Could you plan a route along the green spaces?'],
  ['晴晴', 'Sunny', '夏天等車好熱。你覺得邊度最需要加個上蓋？', 'Waiting in the sun gets hot. Where would a shelter help most?'],
  ['梁伯', 'Mr Leung', '行得耐想坐低唞下。你會將長椅擺喺邊度？', 'I like a rest on long walks. Where would you put a bench?'],
  ['林老師', 'Ms Lam', '你會點樣由呢度行去最近嘅綠地？試吓用右下角嘅地圖搵路。', 'How would you walk to the nearest green space? Try the map in the lower right.'],
];
let speaker = -1;
function showNeighbour(index) {
  speaker = index;
  conversation.hidden = index < 0;
  speech.hidden = true;
  if (index < 0) return;
  const [zh, en] = neighbours[index];
  talk.textContent = local('同' + zh + '傾偈', 'Talk to ' + en);
}
talk.onclick = () => {
  if (speaker < 0) return;
  const opening = speech.hidden;
  viewer.talk(opening);
  if (!opening) return showNeighbour(speaker);
  const [zh, en, line, translation] = neighbours[speaker];
  speech.hidden = false;
  speech.textContent = local(zh + '「' + line + '」', en + ' “' + translation + '”');
  talk.textContent = local('再見', 'Goodbye');
};
const walk = ambience(get('music'), get('steps'));
get('street-map').setAttribute('role','img');
get('street-map').setAttribute('aria-label',local('社區地圖，箭嘴顯示所在位置和方向','Neighbourhood map with your position and heading'));
let tourState = null;
let seatTimer;
let slideTimer;
let playing = false;
const photoDialog = get('photo-dialog');
const recordDialog = get('record-dialog');
const processDialog = get('process-dialog');
const controlsText = get('controls-text');
const keyboardControls = controlsText.innerHTML;
const touch = matchMedia('(any-pointer: coarse)');
const buttons = [];
let viewer;
let street = -1;
let selection = -1;
let near = -1;
let seatAction;
let seated = false;
let available = false;
let view = 'walk';
let hallNight = false;
let animateStreet = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let returnTarget;
let imageView = 'model';
let angle = 1;

const changeRoom = mountParty(stage, () => available ? viewer : null, () => street, (index, player) => {
  if (street !== index) {
    street = index;
    near = -1;
    if(index>=0)selection = index;
    viewer.load(exhibits[index]);
  }
  setView('follow');
  viewer.meet(player);
  viewport.focus({preventScroll:true});
});

const groupText = exhibit => local(groupLabel(exhibit), groupLabelEn(exhibit));
const titleText = exhibit => local(exhibit.title, exhibit.titleEn);
// Both dialogs and scene announcements remain in the fullscreen surface.
stage.append(photoDialog, processDialog, recordDialog, get('announcer'));
mountFullscreen(stage, get('fullscreen-toggle'), get('fullscreen-label'), [
  ...document.querySelectorAll('.site-bar, .intro, .catalogue, .site-foot'),
]);

for (const [element, zh, en] of [
  [document.querySelector('.header-actions'), '語言及操作', 'Language and controls'],
  [document.querySelector('.stage-actions'), '視角設定', 'View controls'],
  [viewport, '互動 3D 場景', 'Interactive 3D scene'],
  [get('reset'), '返回起點', 'Return to start'],
  [photoDialog.querySelector('.photo-views'), '作品圖片', 'Project images'],
  [photoDialog.querySelector('[data-dismiss]'), '關閉相片', 'Close photos'],
  [recordDialog.querySelector('[data-dismiss]'), '關閉相片', 'Close photos'],
  [processDialog.querySelector('[data-dismiss]'), '關閉製作流程', 'Close design process'],
]) element.setAttribute('aria-label', local(zh, en));
get('reset').title = local('返回起點', 'Return to start');
get('follow-view').title = local('第三人稱步行', 'Third-person walking');

for (const [i, [zhTitle, enTitle, zhBody, enBody]] of processSteps.entries()) {
  const item = document.createElement('li');
  const title = document.createElement('strong');
  title.textContent = local(zhTitle, enTitle);
  const description = document.createElement('p');
  description.textContent = local(zhBody, enBody);
  item.append(title, description);
  const [src, width, height, altZh, altEn, captionZh, captionEn] = processFigures[i];
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.src = src;
  image.loading = 'lazy';
  image.width = width;
  image.height = height;
  image.alt = local(altZh, altEn);
  const caption = document.createElement('figcaption');
  caption.textContent = local(captionZh, captionEn);
  figure.append(image, caption);
  item.append(figure);
  get('process-steps').append(item);
}


const weather=get('weather');
weather.setAttribute('aria-label',local('時間與天氣','Time and weather'));
for(const [value,zh,en] of [['day','☀ 日間','☀ Day'],['dusk','◒ 黃昏','◒ Dusk'],['night','☾ 夜景','☾ Night'],['rain','☂ 雨天','☂ Rain']]) {
  weather.add(new Option(local(zh,en),value));
}
weather.onchange=()=>viewer?.setWeather(weather.value);
const hearts=new Map();
const heartsKey='yl-hearts-1';
let visitor=crypto.randomUUID().replaceAll('-','');
try {
  visitor=localStorage.getItem(heartsKey)||visitor;
  localStorage.setItem(heartsKey,visitor);
} catch {}
let busy=false;
async function refreshHearts(project,liked) {
  if(busy)return;
  busy=true;
  try {
    const response=await fetch('https://keilong-exhibition-rooms.yuen-long-community-exhibition.workers.dev/hearts',{method:'POST',body:JSON.stringify({key:visitor,project,liked}),signal:AbortSignal.timeout(9000)});
    if(!response.ok)throw Error();
    const rows=await response.json();
    for(const [id,btn] of hearts) {
      const row=rows.find(r=>r.project===id);
      btn.setAttribute('aria-pressed',String(!!row?.mine));
      btn.textContent=(row?.mine?'♥':'♡')+' '+(row?.total||0);
    }
  } catch {
    if(project)announce(local('未能送出心心，請重試。','Could not update your heart. Try again.'));
  } finally {busy=false}
}
for (const exhibit of catalogue) {
  const item = document.createElement('li');
  if (exhibit.pending) {
    item.className = 'card-text pending-work';
    const label = document.createElement('span');
    label.textContent = groupText(exhibit) + local(' · 待展出', ' · Coming soon');
    const heading = document.createElement('strong');
    heading.textContent = titleText(exhibit);
    item.append(label, heading);
    get('exhibits').append(item);
    continue;
  }
  const index = exhibits.indexOf(exhibit);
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
  const heart=document.createElement('button');
  heart.className='heart';
  heart.type='button';
  heart.textContent='♡';
  heart.setAttribute('aria-pressed','false');
  heart.title=local('送心心畀','Like ')+titleText(exhibit);
  heart.setAttribute('aria-label',heart.title);
  heart.onclick=()=>refreshHearts(exhibit.id,heart.getAttribute('aria-pressed')!=='true');
  hearts.set(exhibit.id,heart);
  item.append(button,heart);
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

refreshHearts();
function announce(message) {
  get('announcer').textContent = message;
}

function update() {
  const active = exhibits[street];
  const overhead = view === 'overview';
  get('catalogue-count').textContent = local(`${exhibits.length} 組展出中`, `${exhibits.length} on display`);
  stage.dataset.scene = active ? 'street' : 'hall';
  stage.dataset.lighting = !active && hallNight ? 'night' : 'day';
  get('scene-title').textContent = active ? `${groupText(active)} · ${titleText(active)}` : assembly ? hallTitle : local(`${className} 虛擬展館`, `Class ${className} Virtual Gallery`);
  get('gestures').hidden = !available || !!tourState || seated || view === 'drive';
  get('orientation').hidden = !available;
  get('scene-links').hidden = !available || !!tourState;
  get('face-view').hidden = view !== 'follow' || seated;
  get('face-view').textContent = viewer?.front ? local('背面','Back view') : local('正面','Front view');
  get('guide-start').hidden = !!active || seated;
  get('guide-bar').hidden = !available || !tourState;
  get('audio-settings').hidden = !available && !get('audio-settings').querySelector('[aria-pressed=true]');
  if (tourState) {
    const { number, total, title, paused } = tourState;
    get('guide-label').textContent = number + ' / ' + total + '  ·  ' + title;
    get('guide-pause').textContent = paused ? local('繼續','Resume') : local('暫停','Pause');
    get('guide-next').hidden = number === total;
  }
  get('night-toggle').hidden = !!active;
  get('process-open').hidden = !!active;
  get('gallery-view').hidden = !assembly || !!active;
  get('night-toggle').setAttribute('aria-pressed', String(hallNight));
  get('return-hall').hidden = !active;
  get('current-photos').hidden = !active;
  get('drive-view').hidden = !active;
  weather.hidden=!active;
  get('traffic-toggle').hidden = !active;
  get('traffic-toggle').setAttribute('aria-pressed', String(animateStreet));
  get('touch-controls').hidden = !available || overhead || seated || !!tourState || !touch.matches;
  const seat = get('seat-action');
  seat.hidden = !!tourState || !available || !seatAction || overhead || !!active || !!stage.querySelector('dialog[open]');
  get('play-seated').hidden = seat.hidden || !seated;
  seat.textContent = seated ? local('企返起身', 'Stand up') : local('坐低欣賞', 'Sit down');
  get('scene-mode').textContent = !available ? local('相片參觀', 'Photos') : view === 'drive' ? local('街道駕駛', 'Driving') :
    active ? local('社區街景', 'Streetscape') : local('展館', 'Gallery');
  get('enter-street').disabled = !available;
  get('enter-street').textContent = active && street === selection ? local('繼續參觀', 'Continue exploring') : local('走入社區', 'Enter neighbourhood');
  if (!available) controlsText.textContent = local('作品相及平面布局', 'Project photos and plans');
  else if (tourState) controlsText.textContent = local('拖動畫面可退出導賞', 'Drag to leave the tour');
  else if (overhead) controlsText.textContent = local('拖曳或用 Q、E 轉動俯瞰角度', 'Drag or use Q and E to orbit');
  else if (seated) controlsText.textContent = local('拖曳轉向 · 點相放大', 'Drag to look · Select a photo to enlarge');
  else if (seatAction && !touch.matches) controlsText.textContent = local('按 Enter 坐低欣賞畫廊', 'Press Enter to sit and enjoy the gallery');
  else if (view === 'drive') controlsText.textContent = touch.matches ? local('拖搖桿控車 · 另一指拖畫面轉視角', 'Drag the stick to drive · Drag the scene to look') :
    local('W／S 向前或倒車 · A／D 轉軚', 'W/S to move · A/D to steer');
  else if (touch.matches) controlsText.textContent = local('拖搖桿移動 · 另一指拖畫面轉向', 'Drag the stick to move · Drag the scene to look');
  else controlsText.innerHTML = keyboardControls;
  for (const id of ['walk-view', 'follow-view', 'drive-view', 'overview', 'reset', 'party-open']) get(id).disabled = !available;
  for (const [id, mode] of [['walk-view', 'walk'], ['follow-view', 'follow'], ['drive-view', 'drive'], ['overview', 'overview']]) {
    get(id).setAttribute('aria-pressed', String(view === mode));
  }
  get('nearby').hidden = !!tourState || near < 0 || !available || overhead || !!active || photoDialog.open || processDialog.open || recordDialog.open;
  if (near >= 0) get('nearby').textContent = local(`睇 ${groupText(exhibits[near])} 作品`, `View ${groupText(exhibits[near])}`);
  buttons.forEach((button, index) => { button.dataset.active = String(index === (street >= 0 ? street : selection)); });
}

function setView(mode) {
  if (!available) return;
  view = mode;
  viewer.setView(mode);
  update();
}

for (const btn of get('gestures').children) {
  btn.onclick = () => {
    if (!available || seated || tourState || view === 'drive') return;
    if (view !== 'follow') setView('follow');
    viewer.gesture(btn.dataset.gesture);
    if (stage.dataset.menu === 'true') get('game-menu').click();
    viewport.focus({preventScroll:true});
  };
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
  get('photo-source').textContent = view === 'model' ? local(`${exhibit.className} 班學生作品`, `Class ${exhibit.className} student work`) : local('原相俯視圖', 'Original overhead photo');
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
  get('plan-image').hidden = !!exhibit.noPlan;
  setPhotoView('model');
  photoDialog.showModal();
  update();
}

function fail3D() {
  clearTimeout(seatTimer);
  tourState = null;
  seated = false;
  seatAction = null;
  get('street-map').hidden = true;
  available = false;
  viewport.dataset.ready = 'false';
  get('loading').hidden = true;
  get('no-webgl').hidden = false;
  street = -1;
  changeRoom();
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
    const [{ createViewer }, { prepareProcessBoard }] = await Promise.all([
      import('./viewer.js?v=43'), import('./hall-graphics.js?v=43'),
    ]);
    viewer = createViewer(viewport, {
      gesture(action) {
        for (const btn of get('gestures').children) btn.setAttribute('aria-pressed',String(btn.dataset.gesture===action));
      },
      walk, openRecord, neighbour: showNeighbour,
      tour(status) { tourState = status; update(); },
      seat(action, sitting) {
        if (sitting !== seated) announce(sitting ? local('已坐低欣賞畫廊', 'Seated facing the gallery') : local('已企返起身', 'Standing again'));
        clearTimeout(seatTimer);
        if (sitting && !seated) seatTimer = setTimeout(() => {
          if (seated && available && !document.hidden && view !== 'overview' && !document.querySelector('dialog[open]')) startSlides();
        }, 3000);
        seated = sitting;
        seatAction = action;
        update();
      },
      select: index => openPhoto(index),
      nearby: index => { near = index; update(); },
      heading: radians => { get('needle').style.transform = `rotate(${-radians}rad)`; },
      fail: fail3D,
    }, await prepareProcessBoard());
    available = true;
    if (assembly && new URLSearchParams(location.search).get('view') === 'gallery') viewer.visitGallery();
    viewer.setTraffic(animateStreet);
    const target = new URLSearchParams(location.hash.slice(1)).get('street');
    const destination = exhibits.findIndex(item => item.id === target);
    if (destination >= 0) {
      update();
      selection = destination;
      get('enter-street').click();
    }
    viewer.setHallNight(hallNight);
    if (new URLSearchParams(location.search).get('view') === 'follow') setView('follow');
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
    changeRoom();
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
  changeRoom();
  near = -1;
  setView(view === 'follow' || view === 'drive' ? 'follow' : 'walk');
  viewport.focus({ preventScroll: true });
  announce(local(`已返回${groupText(exhibits[group])}展枱`, `Returned to Group ${exhibits[group].group}'s table.`));
});

get('face-view').onclick = () => {
  viewer.flipCamera();
  update();
  if (stage.dataset.menu === 'true') get('game-menu').click();
  viewport.focus({preventScroll:true});
};

get('guide-start').onclick = () => {
  view = 'walk';
  viewer.startTour();
  viewport.focus({preventScroll:true});
};
get('guide-pause').onclick = () => viewer.pauseTour();
get('guide-next').onclick = () => viewer.nextStop();
get('guide-stop').onclick = () => {
  viewer.stopTour();
  viewport.focus({preventScroll:true});
};
get('seat-action').addEventListener('click', () => {
  viewer.toggleSeat();
  viewport.focus({ preventScroll: true });
});
get('nearby').addEventListener('click', () => openPhoto(near));
get('current-photos').addEventListener('click', event => openPhoto(street, event.currentTarget));
for (const [id, mode] of [['walk-view', 'walk'], ['follow-view', 'follow'], ['drive-view', 'drive'], ['overview', 'overview']]) {
  get(id).addEventListener('click', () => {
    setView(mode);
    viewport.focus({ preventScroll: true });
  });
}
get('night-toggle').addEventListener('click', () => {
  hallNight = !hallNight;
  viewer.setHallNight(hallNight);
  update();
  announce(hallNight ? local('展館已切換至夜間燈光', 'Gallery night lighting enabled.') : local('展館已切換至日光', 'Gallery daylight enabled.'));
});
get('traffic-toggle').addEventListener('click', () => {
  animateStreet = !animateStreet;
  viewer.setTraffic(animateStreet);
  update();
  announce(animateStreet ? local('街道動態已開啟', 'Street activity resumed.') : local('已暫停街道動態', 'Street activity paused.'));
});
get('gallery-view').addEventListener('click', () => {
  viewer.visitGallery();
  setView('walk');
  viewport.focus({ preventScroll: true });
  announce(local('已到達製作畫廊，點選展板睇作品相。', 'At the making gallery. Select a panel for photos.'));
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
get('process-open').addEventListener('click', () => {
  viewer?.resetInput();
  clearTimeout(seatTimer);
  processDialog.showModal();
  update();
});
touch.addEventListener('change', () => {
  viewer?.resetInput();
  update();
});

let recordIndex = 0;
function playSlides(enabled) {
  clearTimeout(slideTimer);
  playing = enabled;
  const play = get('slide-play');
  play.setAttribute('aria-pressed', String(playing));
  play.textContent = playing ? local('暫停播放','Pause') : local('自動播放','Play');
  if (playing) slideTimer = setTimeout(() => {
    if (!recordDialog.open || document.hidden) return playSlides(false);
    stepRecord(1);
  }, 5000);
}
function startSlides() {
  openRecord(0);
  playSlides(true);
}
get('play-seated').onclick = startSlides;
get('slide-play').onclick = () => playSlides(!playing);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTimeout(seatTimer);
    if (playing) playSlides(false);
  }
});
function openRecord(index) {
  viewer?.resetInput();
  clearTimeout(seatTimer);
  recordIndex = index;
  playSlides(playing);
  const { src, caption, chapter } = records[index];
  const students = index < studentCount;
  const people = local('學生製作點滴', 'Students at work');
  const models = local('作品製作過程', 'Model stages');
  get('record-section').textContent = students ? people : models;
  get('record-heading').textContent = '0' + (chapter + 1) + '  ' + chapters[chapter];
  get('record-photo').src = src;
  get('record-photo').alt = caption;
  get('record-caption').textContent = caption;
  get('record-count').textContent = students ? (index + 1) + ' / ' + studentCount : (index - studentCount + 1) + ' / 8';
  get('record-switch').textContent = (students ? models : people) + '  ↗';
  if (!recordDialog.open) recordDialog.showModal();
  update();
}
function stepRecord(delta) {
  const [start, count] = recordIndex < studentCount ? [0, studentCount] : [studentCount, records.length - studentCount];
  openRecord(start + (recordIndex - start + count + delta) % count);
}
get('record-links').hidden = !assembly;
get('students').onclick = () => openRecord(0);
get('models').onclick = () => openRecord(studentCount);
get('record-prev').onclick = () => stepRecord(-1);
get('record-next').onclick = () => stepRecord(1);
get('record-switch').onclick = () => {
  const chapter = records[recordIndex].chapter;
  openRecord(recordIndex < studentCount ? studentCount + chapter * 2 : chapter * 6);
};
// Let vertical scrolling and pinch zoom remain native on small screens.
const recordPhoto = get('record-photo');
let swipe;
recordPhoto.onpointerdown = event => {
  swipe = event.isPrimary && event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null;
};
recordPhoto.onpointercancel = () => { swipe = null; };
recordPhoto.onpointerup = event => {
  if (!swipe) return;
  const dx = event.clientX - swipe.x;
  const dy = event.clientY - swipe.y;
  swipe = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) stepRecord(dx < 0 ? 1 : -1);
};
recordDialog.onkeydown = event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    event.stopPropagation();
    stepRecord(event.key === 'ArrowLeft' ? -1 : 1);
  }
};

for (const dialog of [photoDialog, processDialog, recordDialog]) {
  dialog.querySelector('[data-dismiss]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    viewer?.resumeFrame();
    if (dialog === recordDialog) {
      playSlides(false);
      if (!processDialog.open) viewport.focus({ preventScroll: true });
      update();
      return;
    }
    const target = dialog === photoDialog ? returnTarget : get('process-open');
    target?.focus({ preventScroll: true });
    update();
  });
}

update();
init();
