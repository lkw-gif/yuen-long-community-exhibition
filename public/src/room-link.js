const base = 'https://keilong-exhibition-rooms.yuen-long-community-exhibition.workers.dev/visit/';
const endpoint = ({street, room}) => base + (street ? 'street-' + street : room);
let socket;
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
        resolve(Response.json(list,{status}));
      } catch { fail(); }
    };
    ws.onopen = () => { try { ws.send(body); } catch { fail(); } };
    if (ws.readyState === 1) ws.onopen();
  });
}

export async function syncRoom(payload,signal) {
  const url = endpoint(payload);
  const body = JSON.stringify(payload);
  if (Date.now() >= retryAfter) {
    try { return await exchange(url.replace('https:','wss:'),body,signal); }
    catch (err) {
      if (signal.aborted) throw err;
      retryAfter = Date.now()+60000;
    }
  }
  return fetch(url,{method:'POST',credentials:'omit',body,signal});
}

export function leaveRoom(session) {
  socket?.close();
  socket = null;
  fetch(endpoint(session),{method:'POST',credentials:'omit',keepalive:true,
    body:JSON.stringify({...session,leave:true})}).catch(()=>{});
}
