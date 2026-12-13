import { local as t } from './language.js';
import { assembly, className, exhibits } from './exhibits.js';

const api = location.hostname.endsWith('.github.io')
  ? 'https://yuen-long-community-exhibition.lui-david-1529.chatgpt.site/api/visit' : '/api/visit';
const randomKey = () => crypto.randomUUID().replaceAll('-','');
const hall = assembly ? 'assembly' : 'class-' + className;
const outfits = [
  ['coat', t('衛衣','Hoodie'), ['#167974','#3366bb','#c3444a','#8951ae']],
  ['pack', t('背囊','Backpack'), ['#ae5f30','#274367','#437c54','#ad496d']],
  ['skin', t('膚色','Skin tone'), ['#edaf76','#f5cfa6','#b37953','#804e39']],
];

export function mountParty(stage, getViewer, currentStreet, visit) {
  const button = document.getElementById('party-open');
  const dialog = document.createElement('dialog');
  dialog.id = 'party';
  dialog.setAttribute('aria-labelledby','party-title');
  dialog.innerHTML = `
    <div class="dialog-head"><h2 id="party-title">${t('同學同行','Visit together')}</h2>
      <button class="close-button" type="button" aria-label="${t('關閉','Close')}">×</button></div>
    <form>
      <label>${t('暱稱（請用花名）','Nickname (use an alias)')}
        <input name="alias" maxlength="12" required autocomplete="off"></label>
      <label>${t('房間碼','Room code')}
        <input name="room" required maxlength="12" minlength="4" pattern="[A-Za-z0-9]{4,12}" autocomplete="off"></label>
      <p>${t('同學輸入相同房間碼就可以會合。用 4 至 12 個英文字母或數字，每房最多 12 人。','Share a code of 4–12 letters or numbers with your classmates. Up to 12 visitors per room.')}</p>
      <div id="outfits"></div>
      <div class="party-actions"><button type="submit" class="primary-button"></button>
      <button type="button" id="leave-room" class="text-button">${t('離開房間','Leave room')}</button></div>
      <p role="status"></p>
    </form>
    <div id="roster"></div>`;
  stage.append(dialog);
  const form = dialog.querySelector('form');
  const submit = form.querySelector('[type=submit]');
  const leave = form.querySelector('#leave-room');
  const status = form.querySelector('[role=status]');
  const roster = dialog.querySelector('#roster');
  const room = form.elements.room;
  const alias = form.elements.alias;
  const id = randomKey();
  alias.value = t('同學','Guest') + id.slice(0,3);
  room.value = id.slice(0,6).toUpperCase();
  for (const [field,title,colors] of outfits) {
    const group = document.createElement('fieldset');
    group.innerHTML = '<legend>' + title + '</legend>';
    colors.forEach((color,i) => {
      const choice = document.createElement('input');
      choice.type = 'radio';
      choice.name = field;
      choice.value = String(i);
      choice.style.backgroundColor = color;
      choice.checked = i === 0;
      choice.setAttribute('aria-label',title+' '+(i+1));
      group.append(choice);
    });
    form.querySelector('#outfits').append(group);
  }
  let arriving = false;
  let session, timer, generation = 0, players = [], previousRoster = '';
  const area = () => exhibits[currentStreet()]?.id ?? hall;
  function render() {
    const count = players.length + 1;
    button.textContent = session ? t('同行 · ','Room · ')+count : t('多人同行','Multiplayer');
    submit.textContent = session ? t('更新角色','Save changes') : t('加入房間','Join room');
    room.readOnly = !!session;
    leave.hidden = !session;
    const signature = JSON.stringify(players.map(p=>[p.id,p.name,p.area]));
    if (signature === previousRoster) return;
    previousRoster = signature;
    roster.replaceChildren();
    for (const player of players) {
      const row = document.createElement('div');
      const locationName = document.createElement('span');
      const index = exhibits.findIndex(item=>item.id===player.area);
      const project = exhibits[index];
      const place = project ? t(project.title,project.titleEn) :
        player.area === 'assembly' ? t('禮堂','Hall') : player.area.replace('class-','');
      locationName.textContent = player.name + ' · ' + place;
      row.append(locationName);
      if (project || player.area === hall) {
        const join = document.createElement('button');
        join.className = 'text-button';
        join.textContent = t('會合','Meet');
        join.onclick = () => {
          const latest = players.find(p=>p.id===player.id);
          if (!latest) return;
          dialog.close();
          visit(index,latest);
        };
        row.append(join);
      }
      roster.append(row);
    }
  }
  async function poll(token) {
    if (!session || token !== generation || document.hidden) return;
    const viewer = getViewer();
    if (!viewer) return;
    const place = area();
    const payload = {...session,area:place,...viewer.snapshot()};
    try {
      const response = await fetch(api,{method:'POST',body:JSON.stringify(payload),signal:AbortSignal.timeout(7500)});
      if (token !== generation) return;
      if (response.status === 409) {
        disconnect();
        status.textContent = t('房間已滿，請另選房間碼。','Room full. Choose another code.');
        return;
      }
      if (!response.ok) throw Error();
      const list = await response.json();
      if (token !== generation) return;
      players = list;
      if (arriving) {
        const others = players.filter(p => p.area === area());
        viewer.makeSpace(others);
        arriving = false;
      }
      viewer.showPlayers(players.filter(p=>p.area===area()));
      status.textContent = session.room + ' · ' + t('在線 ','Online ') + (players.length+1) + ' / 12';
      render();
      timer = setTimeout(()=>poll(token),players.length ? 280 : 1000);
    } catch {
      if (token !== generation) return;
      players = [];
      viewer.showPlayers([]);
      render();
      button.textContent = t('重新連線中','Reconnecting');
      status.textContent = t('暫時未能連線，正自動重試。','Connection interrupted. Retrying…');
      timer = setTimeout(()=>poll(token),3000);
    }
  }
  function start() {
    clearTimeout(timer);
    poll(++generation);
  }
  function disconnect() {
    ++generation;
    clearTimeout(timer);
    if (session) fetch(api, {method:'POST',body:JSON.stringify({...session,leave:true}),keepalive:true}).catch(()=>{});
    session = null;
    players = [];
    status.textContent = '';
    getViewer()?.showPlayers([]);
    render();
  }
  button.onclick = () => {
    getViewer()?.resetInput();
    dialog.showModal();
  };
  dialog.querySelector('.close-button').onclick = () => dialog.close();
  leave.onclick = disconnect;
  form.onsubmit = event => {
    event.preventDefault();
    const name = alias.value.trim();
    if (!/^[\p{L}\p{N} _-]{1,12}$/u.test(name)) {
      status.textContent = t('暱稱請用文字或數字，最多 12 字。','Use up to 12 letters or numbers.');
      return;
    }
    room.value = room.value.toUpperCase();
    const data = new FormData(form);
    const style = Object.fromEntries(outfits.map(([field])=>[field,Number(data.get(field))]));
    arriving = !session;
    session = {key:id,room:room.value,name,...style};
    getViewer().dress(style);
    status.textContent = t('連線中…','Connecting…');
    render();
    start();
    dialog.close();
    document.getElementById('follow-view').click();
    if (stage.dataset.menu === 'true') document.getElementById('game-menu').click();
  };
  document.addEventListener('visibilitychange',()=>{if (session && !document.hidden) start();});
  window.addEventListener('pagehide',disconnect);
  render();
}
