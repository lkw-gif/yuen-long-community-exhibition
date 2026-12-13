import { local as t } from './language.js';
import { assembly, hallClasses, className, exhibits } from './exhibits.js';

const github = location.hostname.endsWith('.github.io');
const api = github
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
    <div class="dialog-head"><h2 id="party-title">${t('一齊參觀','Visit together')}</h2>
      <button class="close-button" type="button" aria-label="${t('關閉','Close')}">×</button></div>
    <form>
      <div id="connection"></div>
      <label>${t('暱稱','Nickname')}
        <input name="alias" enterkeyhint="next" maxlength="12" required autocomplete="off"></label>
      <label>${t('房間碼','Room code')}
        <input name="room" enterkeyhint="done" autocorrect="off" autocapitalize="characters" spellcheck="false" required maxlength="12" minlength="4" pattern="[A-Za-z0-9]{4,12}" autocomplete="off"></label>
      <div id="class-rooms" role="group" aria-label="${t('班別預設房','Class rooms')}">
        ${hallClasses.map(name=>'<button type="button" data-code="'+name+'01">'+name+'</button>').join('')}
      </div>
      <p id="room-help"></p>
      <div id="outfits"></div>
      <div class="party-actions"><button type="submit" class="primary-button"></button>
      <button type="button" id="leave-room" class="text-button">${t('離開房間','Leave room')}</button></div>
      <p role="status"></p>
      <div id="recovery" hidden>
        <button type="button" class="text-button"></button>
        <a class="text-button" hidden></a>
      </div>
    </form>
    <div id="roster"></div>`;
  stage.append(dialog);
  const form = dialog.querySelector('form');
  const submit = form.querySelector('[type=submit]');
  const leave = form.querySelector('#leave-room');
  const status = form.querySelector('[role=status]');
  const recovery = form.querySelector('#recovery');
  const retry = recovery.querySelector('button');
  const alternate = recovery.querySelector('a');
  retry.textContent = t('立即重試','Retry now');
  retry.onclick = () => start();
  alternate.textContent = t('用主站加入同房','Join via main site');
  alternate.hidden = !github;
  const connection = dialog.querySelector('#connection');
  const notice = document.createElement('div');
  notice.id = 'network-notice';
  notice.hidden = true;
  stage.querySelector('#viewport').append(notice);
  function hideRecovery() {
    recovery.hidden = notice.hidden = true;
    if (status.parentElement !== form) connection.after(status, recovery);
  }
  function showRecovery() {
    recovery.hidden = false;
    notice.hidden = dialog.open;
    const target = dialog.open ? connection : notice;
    if (status.parentElement !== target) target.append(status, recovery);
  }
  const roster = dialog.querySelector('#roster');
  const room = form.elements.room;
  const alias = form.elements.alias;
  const id = randomKey();
  alias.value = t('同學','Guest') + id.slice(0,3);
  const invited = new URLSearchParams(location.hash.slice(1)).get('join');
  const validInvite = invited && /^[a-z0-9]{4,12}$/i.test(invited);
  const row = new URLSearchParams(location.search).get('row');
  const home = assembly && hallClasses.includes(row) ? row : className;
  room.value = (validInvite ? invited : home + '01').toUpperCase();
  let previousRoom, savedSession, profile;
  const transfer = new URLSearchParams(location.hash.slice(1));
  const resume = !github && transfer.has('resume') && (validInvite || exhibits.some(e => e.id === transfer.get('street')));
  if (validInvite && !resume) dialog.showModal();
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
  if (resume) {
    const nickname = transfer.get('resume') || '';
    if (/^[\p{L}\p{N} _-]{1,12}$/u.test(nickname) && nickname.trim()) {
      alias.value = nickname;
      profile = {name:nickname};
      for (const [field,,colors] of outfits) {
        const value = Number(transfer.get(field));
        profile[field] = colors[value] ? value : 0;
        form.elements[field].value = profile[field];
      }
    }
  }
  alternate.onclick = event => {
    if (!github || !session) return;
    event.preventDefault();
    const link = new URL(document.documentElement.lang.startsWith('en') ? '/en/' : '/',api);
    link.search = location.search;
    const {name,coat,pack,skin,street,room:code} = session;
    link.hash = new URLSearchParams({...(street ? {street} : {join:code}),resume:name,coat,pack,skin});
    location.assign(link.href);
  };
  let arriving = false;
  let failures = 0;
  let pending;
  let lastSuccess = 0;
  let session, timer, generation = 0, players = [], previousRoster = '';
  const area = () => exhibits[currentStreet()]?.id ?? hall;
  const presets = form.querySelector('#class-rooms');
  function refreshChoice() {
    const code = room.value.toUpperCase();
    for (const option of presets.children) {
      option.setAttribute('aria-pressed', String(option.dataset.code === code));
    }
    submit.textContent = !session ? t('加入房間','Join room')
      : session.room !== code ? t('轉房','Switch room') : t('更新角色','Save changes');
  }
  room.oninput = () => {
    const normalized = room.value.normalize('NFKC').replace(/\s/g,'').toUpperCase();
    if (room.value !== normalized) {
      const pos = room.selectionStart;
      room.value = normalized;
      room.setSelectionRange(pos,pos);
    }
    refreshChoice();
  };
  room.addEventListener('focus', () => room.select());
  alias.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && !room.disabled) {
      event.preventDefault();
      room.focus();
    }
  });
  for (const option of presets.children) {
    option.onclick = () => {
      room.value = option.dataset.code;
      refreshChoice();
    };
  }
  function render() {
    const count = players.length + 1;
    const outside = currentStreet() >= 0;
    room.closest('label').hidden = outside;
    room.disabled = outside;
    dialog.querySelector('#room-help').textContent = outside
      ? t('同一作品嘅訪客會自動加入同一個社區，最多 18 人。','Visitors to this project share one street, up to 18 people.')
      : t('揀班別或直接輸入房間碼（4–12 個英文字母或數字）。每房最多 18 人。','Choose a class or type a code of 4–12 letters or digits. Up to 18 per room.');
    button.textContent = session ? t('一齊參觀 · ','Together · ')+count : t('一齊參觀','Visit together');
    presets.hidden = outside;
    refreshChoice();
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
    if (!viewer) {
      timer = setTimeout(() => poll(token), 1500);
      return;
    }
    const place = area();
    const payload = {...session,area:place,...viewer.snapshot()};
    pending = new AbortController();
    const controller = pending;
    const deadline = setTimeout(() => controller.abort(), 11000);
    let list, responseCode;
    try {
      const response = await fetch(api, {
        method: 'POST', body: JSON.stringify(payload), signal: controller.signal,
        credentials: 'omit', headers: {'Content-Type':'text/plain;charset=UTF-8'},
      });
      if (token !== generation) return;
      responseCode = response.status;
      if (response.status === 400 || response.status === 409) {
        disconnect();
        status.textContent = response.status === 409
          ? currentStreet() >= 0 ? t('社區已滿 18 人，可單人參觀或稍後再加入。','Street full (18). Explore solo or try again later.') : t('房間已滿，請另選房間碼。','Room full. Choose another code.')
          : t('請檢查暱稱及房間碼。','Check your nickname and room code.');
        if (!dialog.open) dialog.showModal();
        return;
      }
      if (!response.ok) throw Error();
      list = await response.json();
      if (!Array.isArray(list)) throw new Error('Unexpected visitor response');
    } catch {
      if (token !== generation) return;
      failures++;
      const delay = Math.min(8000, 800 * 2 ** Math.min(failures - 1, 4));
      timer = setTimeout(() => poll(token), delay);
      if (Date.now() - lastSuccess < 6000 && failures < 3) return;
      players = [];
      render();
      if (failures >= 2 || dialog.open) showRecovery();
      button.textContent = t('重新連線中','Reconnecting');
      const issue = !navigator.onLine ? t('裝置離線','Offline') :
        controller.signal.aborted ? t('連線逾時','Timed out') :
        responseCode ? t('服務暫時未能回應','Service unavailable') + ' (' + responseCode + ')' :
        t('未能連接多人服務','Cannot reach multiplayer');
      status.textContent = issue + t('，正自動重試。',' · Retrying automatically.');
      viewer.showPlayers([]);
      return;
    } finally {
      clearTimeout(deadline);
      if (pending === controller) pending = null;
    }
    if (token !== generation) return;
    failures = 0;
    lastSuccess = Date.now();
    hideRecovery();
    timer = setTimeout(() => poll(token), list.length >= 10 ? 550 : list.length ? 340 : 1000);
    try {
      if (token !== generation) return;
      players = list;
      if (arriving) {
        const others = players.filter(p => p.area === area());
        viewer.makeSpace(others);
        arriving = false;
      }
      viewer.showPlayers(players.filter(p=>p.area===area()));
      status.textContent = (currentStreet() >= 0 ? t('社區','Street') : session.room) + ' · ' + t('在線 ','Online ') + (players.length+1) + ' / 18';
      render();
    } catch (error) {
      console.warn('Visitor display failed', error);
      status.textContent = t('已連線，角色顯示出錯。','Connected, but avatars could not be displayed.');
    }
  }
  function start() {
    pending?.abort();
    failures = 0;
    clearTimeout(timer);
    poll(++generation);
  }
  function disconnect() {
    ++generation;
    failures = 0;
    pending?.abort();
    lastSuccess = 0;
    hideRecovery();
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
    if (failures) showRecovery();
    dialog.scrollTop = 0;
  };
  dialog.querySelector('.close-button').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    if (session && failures >= 2) showRecovery();
    if (session) {
      room.value = session.room;
      refreshChoice();
    }
  });
  leave.onclick = disconnect;
  form.onsubmit = event => {
    event.preventDefault();
    const name = alias.value.trim();
    if (!/^[\p{L}\p{N} _-]{1,12}$/u.test(name)) {
      status.textContent = t('暱稱請用文字或數字，最多 12 字。','Use up to 12 letters or numbers.');
      return;
    }
    room.value = room.value.toUpperCase();
    if (github) {
      const url = new URL(document.documentElement.lang.startsWith('en') ? '/en/' : '/', api);
      url.search = location.search;
      url.hash = currentStreet() >= 0 ? 'street=' + area() : 'join=' + room.value;
      alternate.href = url.href;
    }
    hideRecovery();
    const data = new FormData(form);
    const style = Object.fromEntries(outfits.map(([field])=>[field,Number(data.get(field))]));
    if (session && session.room !== room.value) disconnect();
    arriving = !session;
    session = {street:exhibits[currentStreet()]?.id,key:id,room:room.value,name,...style};
    if (!getViewer()) {
      session = null;
      status.textContent = t('請等展館載入後再加入。','Wait for the gallery to load before joining.');
      return;
    }
    profile = {name,...style};
    getViewer().dress(style);
    status.textContent = t('連線中…','Connecting…');
    render();
    start();
    dialog.close();
    document.getElementById('follow-view').click();
    if (stage.dataset.menu === 'true') document.getElementById('game-menu').click();
  };
  document.addEventListener('visibilitychange',()=>{if (session && !document.hidden) start();});
  window.addEventListener('online', () => { if (session) start(); });
  window.addEventListener('pagehide',event=>{
    if (!event.persisted) disconnect();
    else { clearTimeout(timer); ++generation; pending?.abort(); }
  });
  window.addEventListener('pageshow',event=>{if (event.persisted && session) start();});
  render();
  changeRoom.ready = () => {
    if (!resume) return;
    history.replaceState(history.state,'',location.pathname + location.search);
    if (validInvite) form.requestSubmit();
    else if (profile) getViewer().dress(profile);
  };
  return changeRoom;
  function changeRoom() {
    const project = exhibits[currentStreet()];
    if (project && !previousRoom) {
      previousRoom = session?.room ?? room.value;
      savedSession = session;
    }
    disconnect();
    if (project) {
      room.value = 'CITY';
      const style = profile ?? {name:t('同學','Guest') + id.slice(0,3),coat:0,skin:0,pack:0};
      session = {street:project.id,key:id,room:room.value,...style};
      for (const [field] of outfits) form.elements[field].value = style[field];
      alias.value = session.name;
      if (github) {
        const link = new URL(location.href);
        link.hostname = new URL(api).hostname;
        link.pathname = document.documentElement.lang.startsWith('en') ? '/en/' : '/';
        link.hash = 'street=' + project.id;
        alternate.href = link.href;
      }
    } else {
      room.value = previousRoom || room.value;
      previousRoom = null;
      session = savedSession ? {...savedSession,...profile} : null;
      savedSession = null;
      if (session) {
        alias.value = session.name;
        for (const [field] of outfits) form.elements[field].value = session[field];
        getViewer()?.dress(session);
      }
      if (github) {
        const link = new URL(alternate.href || api);
        link.hash = 'join=' + room.value;
        alternate.href = link.href;
      }
    }
    render();
    if (session) {
      arriving = true;
      start();
    }
  };
}
