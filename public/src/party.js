import { local as t } from './language.js';
import { assembly, hallClasses, className, exhibits } from './exhibits.js?v=45';

import { syncRoom, leaveRoom, usingHttp, teach } from './room-link.js?v=45';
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
      <details id="teacher-panel">
        <summary>${t('老師帶隊','Teacher controls')}</summary>
        <p>${t('老師輸入密碼即可集合全房同學。請大家選用同一展館及房間碼。','Enter the teacher password to lead the group. Use the same gallery and room code.')}</p>
        <input type="password" autocomplete="off" maxlength="64" aria-label="${t('老師密碼','Teacher password')}" placeholder="${t('老師密碼','Teacher password')}">
        <button type="button" class="primary-button" id="gather">${t('集合並帶隊','Gather and lead')}</button>
        <button type="button" class="text-button" id="release" hidden>${t('結束帶隊','End tour')}</button>
        <p role="alert"></p>
      </details>
      <div id="recovery" hidden>
        <button type="button" class="text-button"></button>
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
  retry.textContent = t('立即重試','Retry now');
  retry.onclick = () => start();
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
  if (validInvite) dialog.showModal();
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
  let failures = 0;
  let pending;
  let lastSuccess = 0;
  let session, timer, generation = 0, players = [], previousRoster = '';
  const panel=form.querySelector('#teacher-panel'), password=panel.querySelector('input');
  const gather=form.querySelector('#gather'), release=form.querySelector('#release'), feedback=panel.querySelector('p[role]');
  const banner=document.createElement('button');
  banner.id='teacher-banner';
  banner.hidden=true;
  stage.querySelector('#viewport').append(banner);
  let lead, skipped, lastArea, lastEvent, joiningPassword;
  function controls() {
    panel.hidden=!!session?.street || (!session && currentStreet()>=0);
    gather.disabled=!!session?.street || (!session && !password.value);
    password.hidden=!!lead?.own;
    release.hidden=!lead?.own;
    gather.textContent=!session?t('加入並集合','Join and lead'):lead?.own?t('再次集合','Regroup'):t('集合並帶隊','Gather and lead');
    banner.hidden=!lead || skipped===lead.event;
    banner.textContent=lead?.own?t('帶隊中 · 結束帶隊','Leading · End tour'):t('跟隨老師 · 自由參觀','Following teacher · Explore freely');
  }
  async function command(action) {
    if (!session || session.street) return;
    const original=session;
    feedback.textContent='';
    gather.disabled=release.disabled=true;
    try {
      const r=await teach(session,action,password.value);
      if (original!==session) return;
      if (!r.ok) {
        if (!dialog.open) dialog.showModal();
        panel.open=true;
        feedback.textContent=r.status===403?t('老師密碼不正確。','Incorrect teacher password.'):t('請確認已連線，房間內只可有一位帶隊老師。','Check your connection. Only one teacher can lead a room.');
        return;
      }
      dialog.close();
      if (stage.dataset.menu==='true') document.getElementById('game-menu').click();
      if (!pending) start();
    } catch {
      feedback.textContent=t('未能連線，請重試。','Connection failed. Please retry.');
      if (!dialog.open) dialog.showModal();
    } finally {password.value='';release.disabled=false;controls()}
  }
  password.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();gather.click()}};
  password.oninput=controls;
  gather.onclick=()=>session?command('gather'):form.requestSubmit();
  release.onclick=()=>command('end');
  banner.onclick=()=>{
    if (lead?.own) return command('end');
    skipped=lead?.event;
    getViewer()?.track(null);
    controls();
  };
  function followTeacher(info,list) {
    lead=info;
    controls();
    if (!lead) {lastEvent=null; getViewer()?.track(null);return}
    if (lead.own || skipped===lead.event) return;
    const teacher=list.find(p=>p.id===lead.id);
    if (!teacher) return;
    const index=exhibits.findIndex(p=>p.id===teacher.area);
    if (index<0 && teacher.area!==hall) {
      banner.textContent=t('老師在另一展館 · 自由參觀','Teacher in another hall · Explore freely');
      getViewer()?.track(null);
      lastArea=null;
      return;
    }
    if (lastEvent!==lead.event || lastArea!==teacher.area || currentStreet()!==index) {
      lastEvent=lead.event;
      lastArea=teacher.area;
      for(const d of stage.querySelectorAll('dialog[open]'))d.close();
      visit(index,teacher);
    }
    getViewer().track(teacher,parseInt(id.slice(0,4),16)%17);
  }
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
    controls();
    const count = players.length + 1;
    const outside = currentStreet() >= 0;
    button.title = t('一齊參觀','Visit together');
    const guidedStreet=outside && session && !session.street;
    room.closest('label').hidden = outside;
    room.disabled = outside;
    dialog.querySelector('#room-help').textContent = guidedStreet ? t('帶隊參觀沿用展館房間。','Guided visits stay in the gallery room.') : outside
      ? t('每個社區房間最多 18 人，滿座會自動分房。','Each street room holds 18. Full rooms split automatically.')
      : t('揀班別或直接輸入房間碼（4–12 個英文字母或數字）。每房最多 18 人，預設班房滿座會自動分房。','Choose a class or type a code of 4–12 letters or digits. Class rooms split automatically at 18.');
    button.textContent = session ? (session.street ? t('社區 ','Street ')+(session.slot||1) : session.room) + ' · '+count : t('一齊參觀','Visit together');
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
  let lastPose;
  const tried = new Set();
  function changed(a,b) {
    return !b || a.mode !== b.mode || a.lift !== b.lift || Math.hypot(a.x-b.x,a.z-b.z) > .025 || Math.abs(a.yaw-b.yaw) > .025;
  }
  function nextPoll(token, delay) {
    const sent = performance.now();
    const until = sent+delay;
    function check() {
      if (token !== generation || document.hidden) return;
      const pose = getViewer()?.snapshot();
      if (performance.now() >= until || (pose && ((!usingHttp && changed(pose,lastPose)) || (pose.mode !== lastPose?.mode && performance.now()-sent > 1100)))) poll(token);
      else timer = setTimeout(check,Math.min(120,until-performance.now()));
    }
    timer = setTimeout(check,Math.min(560,delay));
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
    const walking = changed(payload,lastPose);
    for (const field of ['x','z','yaw']) payload[field] = Math.round(payload[field]*100)/100;
    pending = new AbortController();
    const controller = pending;
    const deadline = setTimeout(() => controller.abort(), 11000);
    let list, responseCode, guide;
    try {
      const response = await syncRoom(payload,controller.signal);
      if (token !== generation) return;
      responseCode = response.status;
      if (response.status === 409 && (session.street || /^2[A-D]0[1-7]$/.test(session.room))) {
        const slot = session.street ? (session.slot || 1) : Number(session.room.slice(-1));
        tried.add(slot);
        if (tried.size < 8) {
          if (session.street) {
            const {next} = await response.json();
            if (token !== generation) return;
            session.slot = next || slot % 8 + 1;
            while (tried.has(session.slot)) session.slot = session.slot % 8 + 1;
          } else room.value = session.room = session.room.slice(0,-1)+(slot+1);
          timer = setTimeout(()=>poll(token),Math.random()*160);
          return;
        }
      }
      if (response.status === 400 || response.status === 409) {
        disconnect();
        status.textContent = response.status === 409
          ? currentStreet() >= 0 ? t('社區所有房間已滿，可單人參觀或稍後再加入。','All street rooms full. Explore solo or try again later.') : t('房間已滿，請另選房間碼。','Room full. Choose another code.')
          : t('請檢查暱稱及房間碼。','Check your nickname and room code.');
        if (!dialog.open) dialog.showModal();
        return;
      }
      if (!response.ok) throw Error();
      guide=response.lead;
      list = await response.json();
      if (!Array.isArray(list)) throw new Error('Unexpected visitor response');
    } catch {
      if (token !== generation) return;
      failures++;
      const delay = Math.min(8000, 800 * 2 ** Math.min(failures - 1, 4));
      timer = setTimeout(() => poll(token), delay);
      if (Date.now() - lastSuccess < 6000 && failures < 3) return;
      delete button.dataset.connected;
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
    tried.clear();
    lastSuccess = Date.now();
    lastPose = payload;
    hideRecovery();
    nextPoll(token, usingHttp ? 5000 : !list.length ? 2300 : walking ? 560 : 1250);
    if (joiningPassword) {
      password.value=joiningPassword;
      joiningPassword=null;
      command('gather');
    }
    if (guide?.event!==lead?.event || players!==list || guide) followTeacher(guide,list);
    if (players === list && !arriving && button.dataset.connected) return;
    button.dataset.connected = "true";
    try {
      if (token !== generation) return;
      players = list;
      if (arriving) {
        const others = players.filter(p => p.area === area());
        viewer.makeSpace(others);
        arriving = false;
      }
      viewer.showPlayers(players.filter(p=>p.area===area()));
      status.textContent = (session.street ? t('社區 ','Street ') + (session.slot || 1) : session.room) + ' · ' + t('在線 ','Online ') + (players.length+1) + ' / 18';
      render();
    } catch (error) {
      console.warn('Visitor display failed', error);
      status.textContent = t('已連線，角色顯示出錯。','Connected, but avatars could not be displayed.');
    }
  }
  function start() {
    tried.clear();
    delete button.dataset.connected;
    pending?.abort();
    failures = 0;
    clearTimeout(timer);
    poll(++generation);
  }
  function disconnect() {
    ++generation;
    failures = 0;
    pending?.abort();
    lastPose = null;
    lastSuccess = 0;
    hideRecovery();
    clearTimeout(timer);
    if (session) leaveRoom(session);
    session = null;
    lead=lastEvent=skipped=joiningPassword=null;
    getViewer()?.track(null);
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
    password.value=''; feedback.textContent='';
    if (session  && failures >= 2) showRecovery();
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
    hideRecovery();
    const data = new FormData(form);
    const style = Object.fromEntries(outfits.map(([field])=>[field,Number(data.get(field))]));
    if (session && session.room !== room.value) disconnect();
    if (!session && panel.open && !panel.hidden) joiningPassword=password.value;
    arriving = !session;
    session = {slot:session?.slot,street:session && !session.street ? undefined : exhibits[currentStreet()]?.id,key:id,room:room.value,name,...style};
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
  return changeRoom;
  function changeRoom() {
    if (session && !session.street && (lead || (currentStreet()<0 && !previousRoom))) {
      if (lead && !lead.own) banner.onclick();
      if (!pending) start();
      return;
    }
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
    }
    render();
    if (session) {
      arriving = true;
      start();
    }
  };
}
