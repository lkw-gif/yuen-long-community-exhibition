const base = 'https://keilong-exhibition-rooms.yuen-long-community-exhibition.workers.dev/visit/';
const endpoint = ({street, room, slot}) => base + (street ? 'street-' + street + (slot > 1 ? '-s'+slot : '') : room);
let socket;
let version;
let previous = [];
export let usingHttp = false;
let retryAfter = 0;

function exchange(url, body, signal) {
  return new Promise((resolve,reject) => {
    if (!socket || socket.url !== url || socket.readyState >= 2) {
      socket?.close();
      socket = new WebSocket(url);
    }
    const ws = socket;
    const timer = setTimeout(fail, 3500);
    function cleanup() {
      clearTimeout(timer);
      signal.removeEventListener('abort',fail);
      ws.onopen = ws.onerror = ws.onmessage = ws.onclose = null;
    }
    function fail() {
      cleanup();
      ws.close();
      reject(new Error('Socket unavailable'));
    }
    signal.addEventListener('abort',fail,{once:true});
    ws.onclose = ws.onerror = fail;
    ws.onmessage = event => {
      try {
        const [status,list] = JSON.parse(event.data);
        cleanup();
        resolve({ok:status===200,status,json:()=>list});
      } catch { fail(); }
    };
    ws.onopen = () => { try { ws.send(body); } catch { fail(); } };
    if (ws.readyState === 1) ws.onopen();
  });
}

export async function syncRoom(payload,signal) {
  const url = endpoint(payload);
  const body = JSON.stringify({...payload, compact:1, version});
  const response = await send(url,body,signal);
  if (!response.ok || signal.aborted) return response;
  const data = await response.json();
  if (signal.aborted) throw new Error('Cancelled');
  if (Array.isArray(data)) return {ok:true,status:200,json:()=>data};
  if (data.rows) previous = data.rows.map(([id,name,area,x,z,yaw,mode,coat,skin,pack,lift=0]) =>
    ({id,name,area,x,z,yaw,mode,coat,skin,pack,lift}));
  version = data.version;
  return {ok:true,status:200,lead:data.lead,json:()=>previous};
}

export async function teach({room,key},command,password) {
  return fetch(base+room,{method:'POST',credentials:'omit',body:JSON.stringify({room,key,command,password}),signal:AbortSignal.timeout(9000)});
}

async function send(url,body,signal) {
  if (Date.now() >= retryAfter) {
    try { usingHttp = false; return await exchange(url.replace('https:','wss:'),body,signal); }
    catch (err) {
      if (signal.aborted) throw err;
      retryAfter = Date.now()+300000;
    }
  }
  usingHttp = true;
  return fetch(url,{method:'POST',credentials:'omit',body,signal});
}

export function leaveRoom(session) {
  socket?.close();
  socket = null;
  previous = [];
  version = undefined;
  fetch(endpoint(session),{method:'POST',credentials:'omit',keepalive:true,
    body:JSON.stringify({...session,leave:true})}).catch(()=>{});
}
