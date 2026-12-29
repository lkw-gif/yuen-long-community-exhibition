import { world } from './exhibits.js?v=46';

export const rise = 4.35;
export const run = 7.2;
export const landing = 1;
export function walkways(exhibit) {
  return (exhibit.bridges ?? []).map(([x,z,angle,span,dirs]) => {
    const [cx,cz] = world(x,z);
    const dx = Math.cos(angle), dz = -Math.sin(angle);
    const ends = [-1,1].map((side,i) => {
      const [u,v] = dirs?.[i] ?? [side*dx,side*dz];
      return {x:cx+side*dx*span/2,z:cz+side*dz*span/2,u,v};
    });
    return {cx,cz,dx,dz,span,ends};
  });
}

export function surface(bridge,x,z) {
  const {cx,cz,dx,dz,span,ends}=bridge;
  if (Math.abs((x-cx)*dx+(z-cz)*dz)<=span/2 &&
      Math.abs((z-cz)*dx-(x-cx)*dz)<=.77) return rise;
  for (const end of ends) {
    const a=x-end.x,b=z-end.z;
    const along=a*end.u+b*end.v, side=b*end.u-a*end.v;
    if (Math.abs(side)>.77 || along<-.77 || along>run+landing) continue;
    return rise*(1-Math.max(0,along-landing)/run);
  }
  return null;
}

// Ground and deck share x/z. Only a stair foot can change the walking level.
export function stepBridge(pose,bridges,x0,z0) {
  const old=pose.lift || 0;
  const allowed=(x,z)=>{
    for (const bridge of bridges) {
      const h=surface(bridge,x,z);
      if(h===null) continue;
      if(Math.abs(h-old)<.23){pose.lift=h;return true}
      if(!old && h>2.35) return true;
      return false;
    }
    if(old>.23)return false;
    pose.lift=0;
    return true;
  };
  if(allowed(pose.x,pose.z))return;
  if(allowed(x0,pose.z)){pose.x=x0;return}
  if(allowed(pose.x,z0)){pose.z=z0;return}
  pose.x=x0;pose.z=z0;
}

export function phase(t) {
  const s=t%22;
  return {red:s>=11,amber:(s>=9&&s<11)||s>=20,green:s<9,
    walk:s>=12&&s<19,lit:s<16||Math.floor(s*4)%2===0};
}
export function stopForLight(signals,position) {
  return signals.some(({x,z,dx,dz,stop})=>{
    const a=x-position.x,b=z-position.z;
    const forward=a*Math.sin(position.yaw)-b*Math.cos(position.yaw);
    return stop && forward>=4 && forward<6 && Math.abs(a*dz-b*dx)<3.5 &&
      Math.abs(dx*Math.sin(position.yaw)-dz*Math.cos(position.yaw))>.9;
  });
}

export function bridgeRoute(b,d) {
  const leg=run+landing+1, length=2*leg+b.span;
  const cycle=d%(2*length), forward=cycle<length;
  const t=forward?cycle:length*2-cycle;
  let x,z,u,v;
  if(t<leg || t>leg+b.span) {
    const first=t<leg, e=b.ends[first?0:1], offset=first?leg-t:t-leg-b.span;
    x=e.x+offset*e.u; z=e.z+offset*e.v;
    u=first?-e.u:e.u; v=first?-e.v:e.v;
  } else {
    x=b.ends[0].x+b.dx*(t-leg); z=b.ends[0].z+b.dz*(t-leg);
    u=b.dx; v=b.dz;
  }
  return {x,z,yaw:Math.atan2(forward?u:-u,forward?-v:v),lift:surface(b,x,z)??0};
}
