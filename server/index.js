const allowedOrigins = new Set(['https://lkw-gif.github.io','https://yuen-long-community-exhibition.lui-david-1529.chatgpt.site']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/visit') return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin && !allowedOrigins.has(origin)) return new Response(null, {status:403});
    const headers = {'Cache-Control':'no-store','Access-Control-Allow-Origin':origin || url.origin, Vary:'Origin'};
    const reply = (data, status=200) => Response.json(data, {status,headers});
    if (request.method === 'OPTIONS') {
      return new Response(null, {status:204, headers:{
        ...headers, 'Access-Control-Allow-Methods':'POST, OPTIONS',
        'Access-Control-Allow-Headers':'Content-Type, Cache-Control, Pragma',
        'Access-Control-Max-Age':'600',
      }});
    }
    if (request.method !== 'POST') return reply({},405);
    const body = await request.text();
    if (body.length > 700) return reply({},413);
    let payload;
    try { payload = JSON.parse(body); } catch { return reply({},400); }
    const {room:code, street, key, name, area, x, z, yaw, mode, coat, skin, pack, leave} = payload || {};
    if (typeof code !== 'string' || !/^[A-Z0-9]{4,12}$/.test(code) ||
        typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key)) return reply({},400);
    if (street !== undefined && (typeof street !== 'string' || !/^[a-z0-9-]{1,36}$/.test(street) ||
        (!leave && street !== area))) return reply({},400);
    const room = street ? 'street:' + street : code;
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(room + ':' + key));
    const id = Array.from(new Uint8Array(digest).slice(0,12), n=>n.toString(16).padStart(2,'0')).join('');
    const db = env.DB;
    if (leave) {
      await db.prepare('DELETE FROM visitors WHERE room=? AND id=?').bind(room,id).run();
      return reply({});
    }
    if (typeof name !== 'string' || !/^[\p{L}\p{N} _-]{1,12}$/u.test(name) || !name.trim() ||
        typeof area !== 'string' || !/^[a-zA-Z0-9-]{1,36}$/.test(area) ||
        ![coat,skin,pack].every(n=>Number.isInteger(n)&&n>=0&&n<4) ||
        ![x,z,yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<500) ||
        !['walk','sit','drive','wave','dance'].includes(mode)) return reply({},400);
    const now = Date.now();
    const data = JSON.stringify({name,area,x,z,yaw,mode,coat,skin,pack,lift:Math.max(0,Math.min(4.35,Number(payload.lift)||0))});
    const [, , snapshot] = await db.batch([
      db.prepare('DELETE FROM visitors WHERE seen < ?').bind(now-12000),
      db.prepare(`INSERT INTO visitors (room,id,seen,data)
        SELECT ?,?,?,? WHERE (SELECT count(*) FROM visitors WHERE room=?) < 18
          OR EXISTS (SELECT 1 FROM visitors WHERE room=? AND id=?)
        ON CONFLICT(room,id) DO UPDATE SET seen=excluded.seen,data=excluded.data`)
        .bind(room,id,now,data,room,room,id),
      db.prepare('SELECT id,data FROM visitors WHERE room=?').bind(room)
    ]);
    if (!snapshot.results.some(row=>row.id===id)) return reply({},409);
    return reply(snapshot.results.filter(row=>row.id!==id).map(row=>({id:row.id,...JSON.parse(row.data)})));
  }
};
