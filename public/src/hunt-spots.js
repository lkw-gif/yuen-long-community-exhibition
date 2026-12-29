import {world} from './exhibits.js?v=46';
import {passable} from './navigation.js';
import {nearestRoad,roadPaths} from './road-network.js?v=46';
import {surface} from './walkways.js';

// Prefer the interior of a green plot, then try the pavement around a building.
export function huntSpots(e,state){
  const roads=roadPaths(e), spots=[];
  const [sx,sz]=world(...e.start);
  const free=(x,z)=>passable(state.bounds,state.blockers,x,z,1.2) &&
    !state.bridges.some(b=>surface(b,x,z)!==null);
  const anchors=e.parks.map(poly=>world(...[0,1].map(k=>poly.reduce((a,p)=>a+p[k],0)/poly.length)));
  for(const b of state.blockers)anchors.push([b.x,b.z+b.halfD+2],[b.x,b.z-b.halfD-2]);
  for(let i=0;i<2;i++){
    const [a,c]=anchors[(e.group+i*3+e.className.charCodeAt(1))%anchors.length];
    let best=Infinity,spot;
    for(let x=-62;x<=62;x+=2)for(let z=-31;z<=31;z+=2){
      const cost=(a-x)**2+(c-z)**2;
      if(cost>=best || Math.hypot(x-sx,z-sz)<12 || spots.some(s=>Math.hypot(x-s.x,z-s.z)<24)) continue;
      if(!free(x,z)||!free(x-2,z)||!free(x+2,z))continue;
      const road=nearestRoad(roads,x,z);
      if(road.distance<road.width/2+2.5)continue;
      best=cost;spot={x,z};
    }
    spots.push(spot);
  }
  return spots;
}
