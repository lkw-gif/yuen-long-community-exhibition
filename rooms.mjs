import { DurableObject } from 'cloudflare:workers';

const origins = new Set(['https://lkw-gif.github.io','https://yuen-long-community-exhibition.lui-david-1529.chatgpt.site']);
export default {
  async fetch(req,env) {
    const origin = req.headers.get('Origin');
    const path = new URL(req.url).pathname;
    if (path === '/health') return new Response('ok');
    if (!origins.has(origin)) return new Response(null,{status:403});
    const headers = {'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store',Vary:'Origin'};
    if (req.method === 'OPTIONS') return new Response(null,{status:204,headers:{...headers,
      'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Cache-Control, Pragma'}});
    if (!/^\/visit\/(?:[A-Z0-9]{4,12}|street-[a-z0-9-]{1,36})$/.test(path)) return new Response(null,{status:404,headers});
    const result = await env.ROOMS.getByName(path).fetch(req);
    if (result.status === 101) return result;
    return new Response(result.body,{status:result.status,headers:{...headers,'Content-Type':'application/json'}});
  }
};

export class GalleryRoom extends DurableObject {
  people = new Map();
  update(raw,path,socket) {
    if (typeof raw !== 'string' || raw.length>700) return [413,{}];
    let data;
    try { data=JSON.parse(raw); } catch { return [400,{}]; }
    const {key,room,street,area,name,x,z,yaw,mode,coat,skin,pack,leave}=data||{};
    if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) ||
        path !== '/visit/'+(street?'street-'+street+(data.slot>1?'-s'+data.slot:''):room)) return [400,{}];
    const now=Date.now();
    for (const [k,v] of this.people) if (now-v.seen>12000) this.people.delete(k);
    if (leave) { this.people.delete(key); return [200,{}]; }
    if (typeof name !== 'string' || !/^[\p{L}\p{N} _-]{1,12}$/u.test(name) || !name.trim() ||
        typeof area !== 'string' || !/^[a-zA-Z0-9-]{1,36}$/.test(area) || (street && street!==area) ||
        ![coat,skin,pack].every(n=>Number.isInteger(n)&&n>=0&&n<4) ||
        ![x,z,yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<500) ||
        !['walk','sit','drive','wave','dance'].includes(mode)) return [400,{}];
    const existing=this.people.get(key);
    if (!existing && this.people.size>=18) {
      // Spread a burst of arrivals across the overflow rooms in batches of 18.
      if (street && !data.slot && data.compact === 1) {
        if (!this.burst || now-this.burst.start>15000) this.burst = {start:now,count:0};
        return [409,{next:2+Math.floor(this.burst.count++/18)%7}];
      }
      return [409,{}];
    }
    const id=existing?.player.id || crypto.randomUUID();
    const player = {id,name,area,x,z,yaw,mode,coat,skin,pack};
    const entry = {seen:now,socket,player};
    this.people.set(key,entry);
    if (data.compact === 1) {
      const rows = [];
      for (const other of this.people.values()) {
        const p = other.player;
        if (p.id !== id) rows.push([p.id,p.name,p.area,p.x,p.z,p.yaw,p.mode,p.coat,p.skin,p.pack]);
      }
      const state = JSON.stringify(rows);
      entry.state = state;
      entry.version = existing?.state === state ? existing.version : crypto.randomUUID();
      return [200, {version:entry.version,rows:data.version===entry.version ? null : rows}];
    }
    return [200,Array.from(this.people.values(),v=>v.player).filter(p=>p.id!==id)];
  }
  async fetch(req) {
    const path=new URL(req.url).pathname;
    if (req.headers.get('Upgrade')?.toLowerCase()==='websocket') {
      const [client,server]=Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment(path);
      return new Response(null,{status:101,webSocket:client});
    }
    if (req.method!=='POST') return new Response(null,{status:405});
    const [status,body]=this.update(await req.text(),path,null);
    return Response.json(body,{status});
  }
  webSocketMessage(ws,message) {
    ws.send(JSON.stringify(this.update(message,ws.deserializeAttachment(),ws)));
  }
  webSocketClose(ws) {
    for (const [k,v] of this.people) if (v.socket===ws) this.people.delete(k);
    ws.close(1000);
  }
}
