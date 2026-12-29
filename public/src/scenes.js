import { walkways, rise, run, landing, phase, surface } from './walkways.js';
import { nearestRoad, roadPaths } from './road-network.js?v=46';
import { studentCount } from './making.js';
import * as THREE from '../vendor/three.module.min.js';
import { assembly, catalogue, hallClasses, SIZE, exhibits, world } from './exhibits.js?v=46';
import { galleryPrint, comparisonBoard, floorCompass, geographyBoard, heightsBoard, processBoard, studioTitle, tableLabel } from './hall-graphics.js?v=46';
import { local } from './language.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYLINDER = new THREE.CylinderGeometry(1, 1, 1, 12);
const CROWN = new THREE.IcosahedronGeometry(1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const PLANE = new THREE.PlaneGeometry(1, 1);
const shared = new Set([BOX, CYLINDER, CROWN, CONE, PLANE]);

function mesh(group, geometry, material, x, y, z, width, height, depth) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.scale.set(width, height, depth);
  group.add(item);
  return item;
}

const box = (group, material, x, y, z, width, height, depth) =>
  mesh(group, BOX, material, x, y, z, width, height, depth);

function segment(group, material, a, b, width, y, thickness = 0.04) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const surface = box(group, material, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, Math.hypot(dx, dz) + thickness, thickness, width);
  surface.rotation.y = -Math.atan2(dz, dx);
  return surface;
}

function polygon(group, material, points, height) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const object = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  object.rotation.x = -Math.PI / 2;
  object.position.y = height;
  group.add(object);
}

function palette() {
  const colours = new Map();
  return (colour, roughness = 0.79) => {
    const key = `${colour}:${roughness}`;
    if (!colours.has(key)) colours.set(key, new THREE.MeshStandardMaterial({ color: colour, roughness }));
    return colours.get(key);
  };
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function light(scene, outdoor) {
  scene.add(new THREE.HemisphereLight(outdoor ? '#e1efff' : '#fff5e5', outdoor ? '#a2967e' : '#a8997f', outdoor ? 1.85 : 2.2));
  const sun = new THREE.DirectionalLight('#fff0d8', outdoor ? 2.47 : 2.2);
  sun.position.set(...(outdoor ? [-83, 113, 62] : [-25, 44, 14]));
  if (outdoor) {
    sun.castShadow = true;
    const resolution = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
    sun.shadow.mapSize.set(resolution, resolution);
    Object.assign(sun.shadow.camera, { left: -92, right: 92, bottom: -70, top: 84, near: 1, far: 268 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -.00028;
    sun.shadow.normalBias = .13;
    sun.shadow.radius = 2;
  }
  scene.add(sun);
  const fill = new THREE.DirectionalLight('#bcdcff', 0.45);
  fill.position.set(8, 8, -21);
  scene.add(fill);
}

function batchRepeatedMeshes(parent) {
  parent.updateMatrixWorld(true);
  const batches = new Map();
  parent.traverse(object => {
    if (!object.isMesh || object.isInstancedMesh || object.userData.exhibit !== undefined || Array.isArray(object.material) || !shared.has(object.geometry)) return;
    const key = `${object.geometry.id}/${object.material.id}/${!!object.userData.shadowCaster}`;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(object);
  });
  const inverse = parent.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  for (const objects of batches.values()) {
    if (objects.length < 4) continue;
    const [first] = objects;
    const batch = new THREE.InstancedMesh(first.geometry, first.material, objects.length);
    batch.userData.shadowCaster = first.userData.shadowCaster;
    for (const [index, object] of objects.entries()) {
      batch.setMatrixAt(index, matrix.multiplyMatrices(inverse, object.matrixWorld));
      object.removeFromParent();
    }
    batch.computeBoundingSphere();
    parent.add(batch);
  }
}

function facade(colour, width, height, style, detail = false) {
  const glassy = style === 'glass';
  const columns = Math.max(2, Math.min(12, Math.round(width / (glassy ? 1.5 : 2.2))));
  const storeys = Math.max(2, Math.round(height / 3.15));
  const paint = new THREE.Color(colour);
  const shades = ['#63868c', '#506d78', '#7999a2', '#456170', '#a8b6ae'];
  const tw = detail ? 512 : 256;
  const th = detail ? 1024 : 512;
  const lights=[];
  const texture = canvasTexture(tw, th, ctx => {
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, tw, th);
    if (detail) {
      for (let y = 0; y < th; y += 8) {
        ctx.fillStyle = y % 16 ? '#463b3918' : '#ffffff25';
        ctx.fillRect(0, y, tw, 1);
        for (let x = y % 16 ? 8 : 0; x < tw; x += 16) ctx.fillRect(x, y + 1, 1, 7);
      }
    }
    const dx = tw / columns;
    const dy = th / storeys;
    for (let row = 0; row < storeys; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        const x = col * dx + dx * (glassy ? 0.07 : 0.17);
        const y = row * dy + dy * (glassy ? 0.10 : 0.21);
        const w = dx * (glassy ? 0.87 : 0.65);
        const h = dy * (glassy ? 0.81 : 0.58);
        ctx.fillStyle = paint.clone().lerp(new THREE.Color('#283b49'), glassy ? .30 : .50).getStyle();
        ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
        if ((col*11+row*17+row*col)%13<5) lights.push([x,y,w,h]);
        const variation = (col * 7 + row * 3) % shades.length;
        if (detail) {
          const gradient = ctx.createLinearGradient(0, y, 0, y + h);
          gradient.addColorStop(0, '#bacdd2');
          gradient.addColorStop(.37, shades[variation]);
          gradient.addColorStop(1, '#344956');
          ctx.fillStyle = gradient;
        } else ctx.fillStyle = shades[variation];
        ctx.fillRect(x, y, w, h);
        if (detail) {
          ctx.fillStyle = '#e5edf14a';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w * .68, y);
          ctx.lineTo(x, y + h * .58);
          ctx.fill();
          const frame = Math.max(1, w * .055);
          ctx.strokeStyle = '#d5d6cdb8';
          ctx.lineWidth = frame;
          ctx.strokeRect(x + frame / 2, y + frame / 2, w - frame, h - frame);
          ctx.fillStyle = '#1c302baa';
          ctx.fillRect(x, y + h * .68, w, frame);
          ctx.fillStyle = '#f0e6d3a0';
          ctx.fillRect(x - frame, y + h, w + frame * 2, frame);
          if (!glassy && (row * 5 + col * 7) % 8 <= 1) {
            const airY = y + h + dy * .05;
            ctx.fillStyle = '#dad7c7';
            ctx.fillRect(x + w * .73, airY, w * .31, dy * .14);
            ctx.fillStyle = '#66766f';
            for (let grille = 0; grille < 3; grille += 1) ctx.fillRect(x + w * .76, airY + (grille + 1) * dy * .030, w * .24, 1);
          }
        }
        if (glassy || dx > 41) {
          ctx.fillStyle = '#d1ddd5';
          ctx.fillRect(x + w / 2, y, 1, h);
        }
      }
      ctx.fillStyle = '#ffffff38';
      ctx.fillRect(0, (row + 1) * dy - (detail ? 4 : 2), tw, detail ? 4 : 2);
    }
  });
  const surface=new THREE.MeshStandardMaterial({ map: texture, roughness: glassy ? 0.43 : 0.76 });
  surface.userData.windows=()=>{
    surface.emissiveMap=canvasTexture(128,256,c=>{
      c.scale(128/tw,256/th);
      c.fillStyle='black'; c.fillRect(0,0,tw,th);
      lights.forEach(([x,y,w,h],i)=>{
        c.fillStyle=['#ffcb80','#fff2cc','#ffdbae','#90b4d2'][i%4];
        c.fillRect(x,y,w*.46,h); c.fillRect(x+w*.54,y,w*.46,h);
      });
    });
    surface.needsUpdate=true;
  };
  return surface;
}

function building(group, mat, point, detail) {
  const [label, x, z, wp, dp, height, colour, style] = point;
  const [bx, bz] = world(x, z);
  const w = wp * SIZE.width / 100;
  const d = dp * SIZE.depth / 100;
  const block = new THREE.Group();
  block.name = label;
  block.position.set(bx, 0.25, bz);
  group.add(block);
  const roof = mat(new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.24).getStyle());
  const wall = mat(colour);
  const podium = mat(new THREE.Color(colour).lerp(new THREE.Color('#363b40'), detail ? 0.21 : 0.07).getStyle());
  const surfaces = new Map();
  const panel = (width, depth, h) => {
    const key = `${width}:${depth}:${h}`;
    if (!surfaces.has(key)) {
      const side = facade(colour, depth, h, style, detail);
      const front = facade(colour, width, h, style, detail);
      surfaces.set(key, [side, side, roof, wall, front, front]);
    }
    return surfaces.get(key);
  };
  const volume = (x0, z0, y0, width, depth, h) => {
    const materials = h >= 4 ? panel(width, depth, h) : roof;
    box(block, materials, x0, y0 + h / 2, z0, width, h, depth);
    box(block, roof, x0, y0 + h + 0.11, z0, width * 1.012, 0.24, depth * 1.012);
  };
  box(block, podium, 0, 0.24, 0, w, 0.48, d);
  if (detail) {
    box(block, mat('#b8b7a8'), .75, -.18, .7, w + 1.7, .12, d + 1.6);
    box(block, mat('#d8d4c7'), 0, -.05, 0, w + .8, .18, d + .8);
  }
  if (style === 'cruciform') {
    volume(0, 0, .48, w*.4, d*.4, height);
    for (const side of [-1,1]) {
      volume(side*w*.35, 0, .48, w*.3, d*.34, height*.95);
      volume(0, side*d*.35, .48, w*.34, d*.3, height*.95);
    }
    box(block, roof, 0, height+1.15, 0, w*.23, 1.3, d*.23);
  } else if (style === 'oval') {
    mesh(block, CYLINDER, wall, 0,height/2,0,w*.5,height,d*.5);
    for (const level of [.33,.67,1]) mesh(block,CYLINDER,roof,0,height*level,0,w*.51,.32,d*.51);
  } else if (style === 'dome') {
    volume(0,0,0,w*.95,d*.92,height*.55);
    volume(0,0,height*.55,w*.65,d*.65,height*.16);
    mesh(block,CROWN,roof,0,height*.71,0,d*.27,height*.29,d*.27);
  } else if (style === 'deck' || style === 'gate') {
    const deck = style === 'deck';
    for (const side of [-1,1]) {
      volume(side*w*.36,0,0,w*.22,d*.76,height*(deck ? .61 : 1));
      if (deck) volume(side*w*.14,-d*.18,height*.33,w*.19,d*.45,height*.67);
    }
    volume(0,0,height*.28,w*.94,d*.74,height*.055);
    if (!deck) volume(0,0,0,w*.97,d*.93,2.8);
  } else if (style === 'twin') {
    box(block, podium, 0, 1.2, 0, w * .98, 2.4, d * .97);
    volume(-w * .24, -d * .08, 2.4, w * .39, d * .69, height * .91 - 2.4);
    volume(w * .23, d * .08, 2.4, w * .38, d * .72, height - 2.4);
    box(block, roof, w * .23, height + .94, d * .08, w * .2, 1.5, d * .36);
  } else if (style === 'steps' || style === 'cap' || style === 'spire') {
    const spire = style === 'spire';
    const base = height * (spire ? .72 : .55);
    const tier = height * (spire ? .15 : .25);
    volume(0, 0, .48, w * .91, d * .88, base);
    volume(0, -d * .08, base + .48, w * .71, d * .67, tier);
    if (spire || style === 'cap') {
      const h = height - base - tier;
      mesh(block, CONE, roof, 0, base + tier + h / 2 + .48, -d * .08, w * .28, h, d * .28);
    } else {
      volume(-w * .08, -d * .1, base + tier + .48, w * .47, d * .46, height - base - tier);
    }
  } else if (style === 'court' || style === 'arcade') {
    volume(0, -d * .30, .48, w, d * .38, height * .91);
    if (style === 'court') {
      volume(-w * .35, d * .04, .48, w * .29, d * .56, height * .76);
      volume(w * .35, d * .04, .48, w * .29, d * .56, height * .76);
    } else {
      const soffit = 2.9;
      volume(0, d * .18, soffit, w * .97, d * .59, height - soffit);
      for (let i = -2; i <= 2; i += 1) box(block, wall, i * w * .19, soffit / 2, d * .44, .57, soffit, .6);
    }
  } else {
    const isSlender = style === 'slender';
    volume(0, 0, .48, w * (isSlender ? .78 : .94), d * .87, height * .94);
    box(block, roof, 0, height * .97, 0, w * .56, height * .07, d * .57);
    if (isSlender) {
      box(block, roof, -w * .35, height * .48, d * .07, w * .06, height * .94, d * .86);
    }
    if (style === 'glass') {
      for (const offset of [-.43, .43]) {
        box(block, roof, w * offset, height + .85, 0, .26, 1.15, d * .85);
        box(block, roof, 0, height + .85, d * offset, w * .88, 1.15, .26);
      }
    }
  }
  if (detail) {
    block.traverse(object => { if (object.isMesh && object.position.y > 1) object.userData.shadowCaster = true; });
    // Street-facing thresholds and metal canopy details sit against the existing footprint.
    if (!['arcade', 'court', 'deck', 'gate', 'oval'].includes(style)) {
      const paired = style === 'twin';
      const front = d * (style === 'cruciform' ? .5 : paired ? .485 : .442);
      const offset = paired ? w * .23 : 0;
      const doorW = Math.min(w * .27, 2.45);
      const frame = mat('#657a76');
      const glass = mat('#345458', .36);
      box(block, frame, offset, 1.48, front + .035, doorW + .32, 2.63, .12);
      box(block, glass, offset, 1.45, front + .10, doorW, 2.44, .045);
      for (const side of [-.5, 0, .5]) box(block, frame, offset + side * doorW, 1.45, front + .13, .051, 2.48, .065);
      box(block, roof, offset, 2.88, front + .35, doorW + .72, .12, .84);
    }
  }
  return { x: bx, z: bz, halfW: w / 2, halfD: d / 2 };
}

function tree(group, mat, x, z, scale = 1, variant = 0) {
  mesh(group, CYLINDER, mat('#796353'), x, scale * 1.52, z, scale * .22, scale * 3.03, scale * .22).userData.shadowCaster = true;
  const colours = ['#456e4b', '#608457', '#7c9964'];
  for (let i = 0; i < 3; i += 1) {
    const crown = mesh(group, CROWN, mat(colours[(i + variant) % 3]), x + (i - 1) * scale * .72, scale * (3.42 + (i % 2) * .6), z + (i % 2) * scale * .42, scale * 1.44, scale * 1.49, scale * 1.46);
    crown.rotation.y = i * 1.3 + variant;
    crown.userData.shadowCaster = true;
  }
}

function footbridge(group,mat,b) {
  const concrete=mat('#e3dfd3'), metal=mat('#507379'), stripe=mat('#f6c747');
  const top=.3+rise;
  const beam=(a,y,c,h,width)=>{
    const x=c[0]-a[0],z=c[1]-a[1],len=Math.hypot(x,z);
    const m=box(group,metal,(a[0]+c[0])/2,(y+h)/2,(a[1]+c[1])/2,Math.hypot(len,h-y),width,width);
    m.rotation.order='YXZ';m.rotation.y=-Math.atan2(z,x);m.rotation.z=Math.atan2(h-y,len);
  };
  const {cx,cz,dx,dz,span,ends}=b;
  box(group,concrete,cx,top-.16,cz,span,.32,2).rotation.y=-Math.atan2(dz,dx);
  for(const sign of [-1,1]){
    const line=ends.map((e,index)=>{
      const turn=sign*(dx*e.v-dz*e.u);
      const inset=turn>.9 ? .95 : turn<-.9 ? -.95 : 0;
      const shift=index ? -inset : inset;
      const point=[e.x-sign*dz*.95+shift*dx,e.z+sign*dx*.95+shift*dz];
      const side=(index?1:-1)*sign*.94;
      const railEnd=[e.x+e.u-side*e.v,e.z+e.v+side*e.u];
      box(group,metal,point[0],top+.5,point[1],.065,1.05,.065);
      for(const h of [.46,1.04])beam(point,top+h,railEnd,top+h,.075);
      return point;
    });
    for(const h of [.46,1.04])beam(line[0],top+h,line[1],top+h,.075);
    for(let i=1;i<Math.ceil(span/1.5);i++){
      const t=i/Math.ceil(span/1.5);
      box(group,metal,line[0][0]*(1-t)+line[1][0]*t,top+.5,line[0][1]*(1-t)+line[1][1]*t,.055,1,.055);
    }
  }
  for(const {x,z,u,v} of ends){
    const at=(s,w)=>[x+s*u-w*v,z+s*v+w*u];
    const rot=-Math.atan2(v,u);
    box(group,concrete,x,top-.17,z,2,.32,2).rotation.y=rot;
    box(group,concrete,x,top/2,z,.4,top-.3,.4);
    for(let j=0;j<24;j++){
      const [a,c]=at(landing+(j+.5)*run/24,0);
      const y=top-rise*j/24;
      box(group,concrete,a,y-.18,c,run/24+.005,.36,2).rotation.y=rot;
      box(group,stripe,a+u*.12,y+.008,c+v*.12,.05,.018,1.96).rotation.y=rot;
    }
    for(const side of [-.94,.94]){
      for(const h of [.5,1.03])beam(at(1,side),top+h,at(run+1,side),.3+h,.075);
      for(let j=0;j<=6;j++){
        const [a,c]=at(1+run*j/6,side);
        box(group,metal,a,top+.48-rise*j/6,c,.065,1.1,.065);
      }
    }
  }
}

function garden(group,mat,area,roads,bridges,buildings){
  const points=area.map(p=>world(...p));
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const inside=(x,z)=>{
    let ok=false;
    points.forEach(([a,b],i)=>{
      const [c,d]=points[(i+1)%points.length];
      if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))ok=!ok;
    });
    return ok;
  };
  const mid=(Math.min(...zs)+Math.max(...zs))/2;
  let n=0;
  for(let x=Math.min(...xs)+1.25;x<Math.max(...xs);x+=2.6){
    for(let z=Math.min(...zs)+1.3;z<Math.max(...zs);z+=2.6){
      if(!inside(x,z)||!inside(x+.85,z)||!inside(x,z+.85))continue;
      const road=nearestRoad(roads,x,z);
      if(road.distance<road.width/2+1.55||bridges.some(b=>surface(b,x,z)!==null))continue;
      if(buildings.some(([,a,c,w,d])=>Math.abs(world(a,c)[0]-x)<w*.66+1 && Math.abs(world(a,c)[1]-z)<d*.35+1))continue;
      if(Math.abs(mid-z)<1.3){
        box(group,mat('#d9c39d'),x,.17,z,2.59,.035,1.6);
        continue;
      }
      n++;
      if(n%8===1)tree(group,mat,x,z,.73+n%5*.105,n%3);
      else if(n%11===4)bench(group,mat,x,z);
      else if(n%3===2){
        for(let i=-2;i<=2;i++){
          mesh(group,CROWN,mat(i%2?'#47844d':'#77a742'),x+i*.41,.43,z,.39,.34,.43);
          mesh(group,CROWN,mat(['#ffb837','#f4778a','#fff4cf'][(i+2+n)%3]),x+i*.41,.75,z+.1*Math.sin(n+i),.136,.115,.14);
        }
      }else for(let i=-2;i<=2;i++){
        mesh(group,CONE,mat('#679341'),x+i*.12,.34,z+.15*Math.cos(i),.08,.39,.08).rotation.z=i*.22;
      }
    }
  }
}

function junction(group,mat,road){
  const {x,z,yaw,width}=road,dx=Math.sin(yaw),dz=-Math.cos(yaw);
  const frame=mat('#202625'),pole=mat('#919d96');
  const lamps=['#ff3326','#ffba19','#12ea88','#ff3326','#12ea88'].map(()=>new THREE.MeshBasicMaterial());
  const root=new THREE.Group();
  group.add(root);root.position.set(x,0,z);root.rotation.y=-yaw;
  for(const side of [-1,1]){
    const head=new THREE.Group();
    root.add(head);head.position.set(-side*(width/2+.48),0,side*1.85);
    if(side<0)head.rotation.y=Math.PI;
    mesh(head,CYLINDER,pole,0,2,0,.071,3.8,.071);
    box(head,frame,0,3.18,0,.47,1.29,.32);
    box(head,mat('#f6f7ed'),0,3.18,-.13,.55,1.37,.06);
    for(let i=0;i<3;i++){
      const y=3.59-i*.41;
      mesh(head,CYLINDER,lamps[i],0,y,.172,.15,.027,.15).rotation.x=Math.PI/2;
      box(head,frame,0,y+.165,.26,.36,.046,.28);
    }
    box(head,frame,0,1.95,0,.3,.85,.47);
    box(head,mat('#f2b631'),0,1.14,0,.25,.24,.2);
    for(const face of [-1,1])for(let i=0;i<2;i++){
      const lamp=lamps[3+i],y=2.15-i*.4;
      mesh(head,CROWN,lamp,face*.16,y+.12,0,.025,.045,.045);
      box(head,lamp,face*.16,y+.015,0,.025,.13,.061);
      for(const s of [-1,1]){
        box(head,lamp,face*.16,y-.095,s*(i ? .045 : .022),.025,.14,.034).rotation.x=i?-s*.55:0;
        box(head,lamp,face*.16,y+.02,s*.063,.025,.105,.025).rotation.x=i?s*.55:0;
      }
    }
    for(let row=-1;row<=1;row++) box(root,mat('#eeb736'),side*(width/2+.58+row*.19),.374,0,.1,.018,2.5);
    box(root,mat('#f9f9e7'),-side*width/4,.382,side*3.35,width/2,.018,.27);
    for(let i=0;i<10;i++)box(root,mat('#edc347'),(i-4.5)*width/10,.385,side*1.55,.12,.02,.29);
  }
  return {x,z,dx,dz,stop:false,update(t){
    const p=phase(t);
    this.stop=p.red || p.amber;
    [p.red,p.amber,p.green,!p.walk,p.walk&&p.lit].forEach((on,i)=>lamps[i].color.set(on?['#ff3326','#ffba19','#12ea88','#ff3326','#12ea88'][i]:'#333938'));
  }};
}

function streetFurniture(group, mat, x, z, rot) {
  const pole = mat('#486060');
  mesh(group, CYLINDER, mat('#858a7f'), x, .40, z, .21, .39, .21);
  mesh(group, CYLINDER, pole, x, 2.42, z, .075, 4.8, .075);
  const arm = box(group, pole, x + Math.cos(rot) * .45, 4.79, z + Math.sin(rot) * .45, .95, .065, .065);
  arm.rotation.y = -rot;
  box(group, mat('#fff1ca'), x + Math.cos(rot) * .9, 4.75, z + Math.sin(rot) * .9, .34, .09, .24);
}

function rail(group, mat, a, b) {
  const metal = mat('#657d76', .52);
  segment(group, metal, a, b, .056, 1.30, .076);
  segment(group, metal, a, b, .049, .90, .06);
  for (let i = 0; i <= 5; i += 1) {
    const x = THREE.MathUtils.lerp(a[0], b[0], i / 5);
    const z = THREE.MathUtils.lerp(a[1], b[1], i / 5);
    box(group, metal, x, .773, z, .058, 1.03, .058);
  }
}

function bench(group, mat, x, z) {
  box(group, mat('#987051'), x, .69, z, 2.0, .12, .51);
  box(group, mat('#a67a54'), x, 1.07, z - .25, 2.0, .27, .075);
  for (const leg of [-.7, .7]) box(group, mat('#54665c'), x + leg, .44, z, .10, .58, .42);
}

function crossingSign(group, mat, x, z, angle) {
  const signpost = new THREE.Group();
  signpost.position.set(x, 0, z);
  signpost.rotation.y = angle;
  group.add(signpost);
  for (const side of [-1, 1]) mesh(signpost, CYLINDER, mat('#83928a'), side * .67, 1.25, 0, .038, 2.5, .038);
  const surface = canvasTexture(384, 144, ctx => {
    ctx.fillStyle = '#496252';
    ctx.fillRect(0, 0, 384, 144);
    ctx.strokeStyle = '#eff1da';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, 368, 128);
    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 40px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillText(local('行人過路處', 'Pedestrian crossing'), 26, 89, 332);
  });
  const material = new THREE.MeshBasicMaterial({ map: surface, toneMapped: false });
  mesh(signpost, PLANE, material, 0, 2.38, .036, 1.62, .59, 1);
  mesh(signpost, PLANE, material, 0, 2.38, -.036, 1.62, .59, 1).rotation.y = Math.PI;
}

export function makeDistrict(exhibit, detail, mat = palette()) {
  const group = new THREE.Group();
  const baseColour = detail ? '#c9c7b7' : '#f1ebdb';
  box(group, mat(baseColour), 0, -.28, 0, SIZE.width, .56, SIZE.depth);
  exhibit.plots.forEach(([x, y, wp, dp, colour], i) => {
    const pos = world(x, y);
    const material = detail ? mat(new THREE.Color(colour).lerp(new THREE.Color('#c3bdad'), .42).getStyle()) : mat(colour);
    box(group, material, pos[0], .036 + i * .008, pos[1], wp * SIZE.width / 100, .06, dp * SIZE.depth / 100);
  });
  const bridges=walkways(exhibit), roads=roadPaths(exhibit), signals=[];
  for (const area of exhibit.parks) {
    polygon(group, mat(detail ? '#77925e' : '#609343'), area.map(p => world(...p)), .148);
    if (detail) garden(group,mat,area,roads,bridges,exhibit.buildings);
  }
  for (const area of exhibit.water ?? []) {
    polygon(group, mat(detail ? '#508d9e' : '#49a5b8', .48), area.map(p => world(...p)), .17);
  }
  const asphalt = mat(detail ? '#4b5252' : '#30383b');
  const paint = mat(detail ? '#e9e4c9' : '#fff8e4');
  const curb = mat(detail ? '#a19b8c' : '#d4cfbf');
  const paving = mat('#b6afa1');
  const seam = mat('#989287');
  const yellow = mat('#c8a457');
  const routes = exhibit.roads.map(([width, path, colour]) => ({ width, path: path.map(point => world(...point)), colour }));
  function routeDistance(x, z, a, b) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z);
  }
  routes.forEach(({ width, path, colour }, route) => {
    for (let i = 1; i < path.length; i += 1) {
      const from = path[i - 1];
      const to = path[i];
      const y = .197 + (route * 8 + i) * .0013;
      const bed = colour ? mat(detail ? colour : '#a56454') : asphalt;
      const pavedWidth = width + (detail ? 2.5 : .8);
      segment(group, curb, from, to, pavedWidth, y, .15);
      segment(group, bed, from, to, width, y + .08);
      for (const end of [from, to]) {
        mesh(group, CYLINDER, curb, end[0], y - .002, end[1], pavedWidth / 2, .15, pavedWidth / 2);
        mesh(group, CYLINDER, bed, end[0], y + .077, end[1], width / 2, .04, width / 2);
      }
      const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const dx = (to[0] - from[0]) / dist;
      const dz = (to[1] - from[1]) / dist;
      for (let offset = 4; offset < dist - 3; offset += 6.5) {
        const x = from[0] + dx * offset;
        const z = from[1] + dz * offset;
        if (routes.some((street, j) => j !== route && street.path.slice(1).some((p, k) => routeDistance(x, z, p, street.path[k]) < street.width / 2 + 1))) continue;
        segment(group, paint, [x, z], [x + dx * 2.2, z + dz * 2.2], .18, .345, .013);
      }
      if (detail && dist > 15) {
        const pos = dist * .62;
        const curbPoint = (along, lateral) => [from[0] + dx * along - dz * lateral, from[1] + dz * along + dx * lateral];
        streetFurniture(group, mat, ...curbPoint(pos, width / 2 + .94), Math.atan2(-dx, dz));
        for (const side of [-1, 1]) {
          const sidewalk = side * (width / 2 + .71);
          const edge = side * (width / 2 - .22);
          const level = .277 + route * .0152 + i * .0011;
          segment(group, paving, curbPoint(2.6, sidewalk), curbPoint(dist - 2.6, sidewalk), 1.00, level, .019);
          segment(group, yellow, curbPoint(3.4, edge), curbPoint(dist - 3.4, edge), .07, level + .029, .013);
          for (let step = 4.6; step < dist - 4; step += 3.3) {
            segment(group, seam, curbPoint(step, sidewalk - .50), curbPoint(step, sidewalk + .50), .028, level + .012, .008);
          }
        }
        if (i % 2 && dist > 23) {
          const line = width / 2 + .31;
          rail(group, mat, curbPoint(pos + 1.1, line), curbPoint(pos + 4.3, line));
        }
      }
    }
  });
  for (const [x, z, direction] of detail ? [] : exhibit.crossings) {
    const [cx, cz] = world(x, z);
    for (let i = -2; i <= 2; i += 1) {
      const crossing = box(group, paint, cx + (direction === 'x' ? i * .74 : 0), .37, cz + (direction === 'z' ? i * .74 : 0), .43, .018, 4.7);
      crossing.rotation.y = direction === 'x' ? 0 : Math.PI / 2;
    }
  }
  const blockers = exhibit.buildings.map(b => building(group, mat, b, detail));
  for(const [left,right,row] of exhibit.corridors??[]){
    const [x,z]=world((left+right)/2,row),width=(right-left)*SIZE.width/100;
    for(const y of [4.8,7]) box(group,mat('#6945a1'),x,y,z,width,.25,3);
    for(const side of [-1,1]) {
      box(group,mat('#6945a1'),x,5.3,z+side*1.4,width,1,.15);
      for(let i=-2;i<=2;i++)box(group,mat('#60468a'),x+i*width/5,6,z+side*1.4,.16,2,.16);
    }
  }
  for (const b of bridges) footbridge(group,mat,b);
  if(detail) for(const [x,z] of exhibit.crossings) {
    const signal=junction(group,mat,nearestRoad(roads,...world(x,z)));
    signal.update(0);
    signals.push(signal);
  }
  if (exhibit.heroTree) tree(group, mat, ...world(...exhibit.heroTree), 2.03, 1);
  batchRepeatedMeshes(group);
  return { group, blockers, bridges, signals };
}

function graphic(group, x, y, z, width, height, pixelsWide, pixelsHigh, paint, transparent = false) {
  const map = canvasTexture(pixelsWide, pixelsHigh, paint);
  const material = new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false, depthWrite: !transparent });
  return mesh(group, PLANE, material, x, y, z, width, height, 1);
}

function concreteTiles() {
  const finish = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#f3f2ef';
    ctx.fillRect(0, 0, 256, 256);
    for (let index = 1; index < 1700; index += 1) {
      const x = index * 129.937 % 256;
      const y = index * index * 11.739 % 256;
      ctx.fillStyle = index % 3 ? '#87827914' : '#ffffff8a';
      const size = .4 + index % 7 * .21;
      ctx.fillRect(x, y, size * 1.4, size);
    }
  });
  return ['#bcb9b2', '#c1bfb7', '#bebcb6', '#c4c1bb'].map(color =>
    new THREE.MeshStandardMaterial({ color, map: finish, roughness: .83 }));
}

function timberMaterial(vertical = false) {
  const map = canvasTexture(1024, 1024, ctx => {
    ctx.fillStyle = '#965528';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let x = 0; x < 1024; x += 32) {
      const offset = vertical ? 0 : (x * 13) % 256;
      const length = vertical ? 1024 : 256;
      for (let y = -offset; y < 1024; y += length) {
        ctx.fillStyle = ['#d69250', '#ce8744', '#e4a663', '#d89859', '#e4a15b'][Math.floor(Math.random() * 5)];
        ctx.fillRect(x, y, 31, length - 1);
        for (let k = 0; k < 30; k++) {
          ctx.fillStyle = k % 2 ? '#85421720' : '#ffedbd23';
          ctx.fillRect(x + Math.random() * 30, y + Math.random() * length, .8, Math.random() * length * .6);
        }
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, vertical ? 1 : 4);
  return new THREE.MeshStandardMaterial({ map, color: vertical ? '#d8b28d' : '#fff6e0', roughness: .52 });
}

function curtain(scene, x, y, z, width, height, folds, material) {
  const fabric = new THREE.PlaneGeometry(width, height, folds * 10, 1);
  const position = fabric.attributes.position;
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, .105 * Math.sin(i % (10 * folds + 1) * Math.PI / 5));
  }
  fabric.computeVertexNormals();
  mesh(scene, fabric, material, x, y, z, 1, 1, 1);
}

// Shared light falloff textures keep the eight gallery bays independent of
// the real-time lights on the models. The photos themselves stay colour-neutral.
function galleryLighting(scene) {
  function wash(centre, stops) {
    const map = canvasTexture(256, 256, ctx => {
      ctx.translate(128, centre);
      ctx.scale(128, 256 - centre);
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      stops.forEach(([position, colour]) => gradient.addColorStop(position, colour));
      ctx.fillStyle = gradient;
      ctx.fillRect(-1, -1, 2, 2);
    });
    return new THREE.MeshBasicMaterial({
      map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      toneMapped: false,
    });
  }
  const wall = wash(128, [[0, '#ffedc6'], [.52, '#ffcc82'], [1, '#000000']]);
  const floor = wash(0, [[0, '#ffdd96'], [.43, '#be803e'], [1, '#000000']]);
  const halo = wash(128, [[0, '#fff8dc'], [.32, '#ffd898'], [1, '#000000']]);

  function bay(position, side) {
    const width = side ? 5.4 : 6.8;
    const facing = side ? -Math.PI / 2 : Math.PI;
    const face = (material, depth, y, w, h) => {
      const surface = mesh(scene, PLANE, material, side ? depth : position, y,
        side ? position : depth, w, h, 1);
      surface.rotation.y = facing;
    };
    // Wall wash sits behind the frame, so it never obscures student faces.
    face(wall, side ? 14.88 : 29.755, 3.45, width * 1.32, 8.1);
    face(halo, side ? 14.44 : 28.91, side ? 4.95 : 7.4, width, .78);
    const reflection = mesh(scene, PLANE, floor, side ? 12.85 : position, .009,
      side ? position : 27.75, width * 1.22, 4.05, 1);
    reflection.rotation.set(-Math.PI / 2, 0, side ? -Math.PI / 2 : Math.PI);
  }
  function board(x, y, z, width, height, side) {
    const surface = mesh(scene, PLANE, wall, x, y, z, width, height, 1);
    surface.rotation.y = side ? -Math.PI / 2 : 0;
  }

  function fixture(x, y, z, width, side) {
    const surface = mesh(scene, PLANE, halo, x, y, z, width, .81, 1);
    surface.rotation.y = side ? -Math.PI / 2 : 0;
  }

  return {
    bay, board, fixture,
    setNight(night) {
      wall.opacity = night ? .46 : .085;
      floor.opacity = night ? .42 : .075;
      halo.opacity = night ? .66 : .21;
    },
  };
}

function assemblyRoom(images) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dcebf1');
  const mat = palette();
  const timber = timberMaterial(true);
  const white = mat('#faf8ed');
  const frame = mat('#3d4140');
  const brass = mat('#c38b45');
  const velvet = mat('#a11126');
  const glow = new THREE.MeshBasicMaterial({ color: '#fff3d3', toneMapped: false });
  const sky = new THREE.HemisphereLight('#fff8ef', '#e1c09d', 1.94);
  const sun = new THREE.DirectionalLight('#fff0d8', 2.45);
  sun.position.set(-26, 18, 15);
  sun.target.position.z = 6;
  scene.add(sun.target);
  sun.castShadow = true;
  const resolution = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
  sun.shadow.mapSize.set(resolution, resolution);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 25, bottom: -25, near: 1, far: 70 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .028;
  sun.shadow.bias = -.0003;
  const fill = new THREE.DirectionalLight('#ffe1b4', .85);
  fill.position.set(4, 9, 12);
  scene.add(sky, sun, fill);

  box(scene, timberMaterial(), 0, -.1, 6, 30, .2, 48);
  box(scene, timber, 0, 5, -18, 30, 10, .2);
  box(scene, timber, 0, 5, 30, 30, 10, .2);
  box(scene, timber, 15, 3.1, 6, .2, 6.2, 48);
  box(scene, white, 15, 8.1, 6, .2, 3.8, 48);
  box(scene, timber, -15, .45, 6, .22, .9, 48);
  box(scene, white, -15, 9, 6, .22, 2, 48);
  const exterior = new THREE.Group();
  box(exterior, mat('#a4b58d'), -25, -.23, 6, 20, .2, 54);
  for (let i = 0; i < 12; i++) {
    const z = i * 4 - 16;
    tree(exterior, mat, -20 - i % 2, z, 1.6, i + 2);
    box(exterior, mat('#d9dedf'), -30, 4, z, 5, 9 + i % 4 * 2, 3.9);
  }
  for (let z = -18; z <= 30; z += 2) {
    box(scene, frame, -15, 4.45, z, .16, 7.1, .09).userData.shadowCaster = true;
    if (z % 6 === 0) box(scene, white, -14.92, 4.5, z, .36, 9, .36).userData.shadowCaster = true;
  }
  for (const y of [.9, 2.2, 5.7, 8]) {
    box(scene, frame, -15, y, 6, .16, .11, 48).userData.shadowCaster = true;
  }
  const ceiling = new THREE.Group();
  box(ceiling, white, 0, 10.1, 6, 30, .2, 48);
  for (let z = -15; z <= 27; z += 6) {
    box(ceiling, white, 0, 9.7, z, 30, .6, .42);
    for (const x of [-10, -4, 4, 10]) {
      box(ceiling, frame, x, 9.32, z, 2.8, .16, .38);
      box(ceiling, glow, x, 9.22, z, 2.7, .06, .33);
    }
  }

  // Raised stage and pleated proscenium, facing the entrance.
  box(scene, timber, 0, .65, -16, 20, 1.3, 4);
  box(scene, brass, 0, 1.31, -16, 20.15, .12, 4.12);
  curtain(scene, 0, 5.1, -17.5, 18, 7.5, 36, mat('#ddbe98'));
  curtain(scene, 0, 8.42, -16.76, 20, 1.28, 44, velvet);
  const blockers = [{ x: 0, z: -16, halfW: 10.1, halfD: 2.1 }];
  for (const side of [-1, 1]) {
    curtain(scene, side * 9, 4.6, -17.1, 2, 6.5, 6, velvet);
    box(scene, frame, side * 12.5, 7, -17.5, .95, 1.62, .8);
    for (let i = 0; i < 7; i++) {
      box(scene, timber, side * (10.2 + .39 * i), (7 - i) * .095, -15.3, .4, (7 - i) * .19, 2.5);
    }
    blockers.push({ x: side * 11.4, z: -15.3, halfW: 1.45, halfD: 1.3 });
    for (let i = 0; i < 3; i++) {
      box(scene, brass, side * (10.12 + 1.22 * i), 1.77 - .61 * i, -14.1, .06, 1.13, .06);
    }
    box(scene, brass, side * 11.34, 1.71, -14.1, 2.83, .075, .075).rotation.z = -side * .46;
  }
  const prints = [];
  const lighting = galleryLighting(scene);
  box(scene, frame, 0, 4.35, -15.5, 13.64, 4.78, .16);
  prints.push(graphic(scene, 0, 4.35, -15.4, 13.5, 4.64, 1280, 440, ctx => studioTitle(ctx, images[3])));
  lighting.board(0, 5.2, -15.6, 16.9, 7.4, false);
  for (const x of [-5, -2, 2, 5]) {
    box(scene, frame, x, 6.9, -15.28, .05, .45, .44);
    box(scene, glow, x, 7.1, -15.03, 1.2, .09, .13);
    lighting.fixture(x, 7.1, -14.95, 1.95, false);
  }
  for (const [z, draw] of [[-9, geographyBoard], [0, ctx => processBoard(ctx, images)]]) {
    const width = z === 0 ? 8 : 6;
    box(scene, frame, 14.8, 3.28, z, .13, 3.59, width + .14);
    const panel = graphic(scene, 14.72, 3.28, z, width, 3.45, z === 0 ? 1440 : 960, 560, draw);
    panel.rotation.y = -Math.PI / 2;
    prints.push(panel);
    box(scene, glow, 14.52, 5.26, z, .13, .09, width * .78);
    lighting.board(14.88, 3.68, z, width + 2, 5.7, true);
    lighting.fixture(14.44, 5.26, z, width * .96, true);
  }

  const tables = [];
  const models = [];
  // Two sets of photos share the same chapter numbers.
  const galleryPanels = [];
  for (let i = 0; i < 4; i++) {
    const z = 9 + i * 5.45;
    box(scene, frame, 14.8, 3, z, .13, 3.5, 5.16);
    const panel = graphic(scene, 14.72, 3, z, 5.04, 3.36, 1200, 800,
      ctx => galleryPrint(ctx, i, images, true));
    panel.rotation.y = -Math.PI / 2;
    panel.userData.record = studentCount + i * 2;
    galleryPanels.push(panel);
    lighting.bay(z, true);
    box(scene, glow, 14.52, 4.95, z, .13, .09, 4);
  }
  box(scene, white, 0, 3.82, 29.83, 28.6, 7.2, .12);
  const banner = graphic(scene, 0, 6.21, 29.73, 26.8, 1.52, 2048, 116, ctx => {
    ctx.fillStyle = '#143849';
    ctx.fillRect(0, 0, 2048, 116);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 60px sans-serif';
    ctx.fillText(local('製作畫廊   /   從平面到立體', 'Making Gallery   /   From plan to model'), 42, 79);
    ctx.font = '36px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(local('點選展板放大相片', 'Select a panel for photos'), 2008, 74);
  });
  banner.rotation.y = Math.PI;
  // The gallery heading stays lit with the photographs.
  for (let i = 0; i < 4; i++) {
    const x = 10.2 - 6.8 * i;
    box(scene, frame, x, 3, 29.68, 6.5, 4.38, .15);
    const print = graphic(scene, x, 3, 29.59, 6.36, 4.24, 1200, 800,
      ctx => galleryPrint(ctx, i, images, false));
    print.rotation.y = Math.PI;
    print.userData.record = i * 6;
    galleryPanels.push(print);
    lighting.bay(x, false);
    box(scene, frame, x, 7.48, 29.31, 5.4, .12, .88);
    box(scene, glow, x, 7.4, 29.02, 5.28, .05, .19);
  }
  // Low oak benches leave the central aisle and both ends clear.
  const oak = new THREE.MeshStandardMaterial({
    roughness: .55,
    map: canvasTexture(512, 128, ctx => {
      ctx.fillStyle = '#c08753';
      ctx.fillRect(0, 0, 512, 128);
      for (let i = 0; i < 380; i++) {
        ctx.fillStyle = i % 3 ? '#62301420' : '#ffe7bf44';
        ctx.fillRect((i * 83) % 680 - 168, (i * 17) % 128, 30 + i % 149, .85);
      }
    }),
  });
  const contact = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: canvasTexture(256, 64, ctx => {
      ctx.shadowColor = '#241408';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 300;
      ctx.fillStyle = '#241408';
      ctx.fillRect(-282, 17, 220, 30);
    }),
    opacity: .44,
  });
  const benches = [];
  for (const x of [-5.3, 5.3]) {
    const z = 23.6;
    const bench = { x, z, halfW: 2.2, halfD: .38 };
    benches.push(bench);
    blockers.push(bench);
    mesh(scene, PLANE, contact, x, .012, z, 5.15, 1.44, 1).rotation.x = -Math.PI / 2;
    for (const dz of [-.255, 0, .255]) {
      box(scene, oak, x, .495, z + dz, 4.4, .13, .245).userData.shadowCaster = true;
    }
    box(scene, frame, x, .382, z, 4.04, .10, .48).userData.shadowCaster = true;
    for (const dx of [-1.95, 1.95]) {
      box(scene, oak, x + dx, .23, z, .18, .4, .73).userData.shadowCaster = true;
      box(scene, frame, x + dx, .025, z, .15, .05, .68);
    }
  }
  // Reuse a soft pool of light across vacant displays to limit mobile light count.
  const tableLights = [];
  const pool = canvasTexture(256, 256, ctx => {
    const gradient = ctx.createRadialGradient(128, 128, 15, 128, 128, 155);
    gradient.addColorStop(0, '#fff5d8');
    gradient.addColorStop(.6, '#dcb683');
    gradient.addColorStop(1, '#000000');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  });
  const poolMaterial = new THREE.MeshBasicMaterial({ map: pool, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
  const selectedRow = hallClasses.indexOf(new URLSearchParams(location.search).get('row'));
  const rowZ = row => -9 + row * 6.4;
  const accents = ['#39739a', '#35836d', '#aa673a', '#853f61'];
  for (const [row, name] of hallClasses.entries()) {
    const z = rowZ(row);
    for (const [column, x] of [-10.6, -4.25, 4.25, 10.6].entries()) {
      const number = column + 1;
      const index = exhibits.findIndex(item => item.className === name && item.group === number);
      const project = exhibits[index];
      const bounds = { x, z, halfW: 2.38, halfD: 1.46 };
      blockers.push(bounds);
      for (const dx of [-2.14, 2.14]) {
        for (const dz of [-1.24, 1.24]) {
          box(scene, white, x + dx, .49, z + dz, .09, .98, .09).userData.shadowCaster = true;
        }
      }
      box(scene, white, x, .995, z, 4.76, .11, 2.92).userData.shadowCaster = true;
      box(scene, white, x, .82, z + 1.38, 4.62, .27, .07);
      const pending = !project && catalogue.find(item => item.className === name && item.group === number);
      const prefix = pending ? pending.title + ' · ' : '';
      const info = project ?? { className: name, group: number, accent: accents[row], title: prefix + '待展出', titleEn: prefix + 'Coming soon' };
      const plaque = graphic(scene, x, 1.055, z + 1.22, 1.26, .405, 768, 256, ctx => tableLabel(ctx, info));
      plaque.rotation.x = -Math.PI / 2;
      graphic(scene, x, .837, z + 1.421, 1.45, .275, 580, 110, ctx => {
        ctx.fillStyle = accents[row];
        ctx.fillRect(0, 0, 580, 110);
        ctx.fillStyle = 'white';
        ctx.textAlign = 'center';
        ctx.font = 'bold 71px sans-serif';
        ctx.fillText(local(`${name} 第 ${number} 組`, `${name} · Group ${number}`), 290, 80);
      });
      mesh(ceiling, CYLINDER, frame, x, 8.15, z, .035, 3.7, .035);
      mesh(ceiling, CYLINDER, frame, x, 6.25, z, .26, .44, .26);
      mesh(ceiling, CYLINDER, glow, x, 6.015, z, .22, .035, .22);
      mesh(scene, PLANE, poolMaterial, x, 1.052, z, 4.75, 2.91, 1).rotation.x = -Math.PI / 2;
      if (row === 0) {
        const spot = new THREE.SpotLight('#fff0d1', 0, 9, .51, .52, 2);
        spot.position.set(x, 6, z + .6);
        spot.target.position.set(x, 1.1, z - .12);
        scene.add(spot, spot.target);
        tableLights.push(spot);
      }
      if (!project) continue;
      box(scene, mat('#bba789'), x, 1.073, z - .18, 3.98, .04, 2.17);
      const { group } = makeDistrict(project, false, mat);
      group.scale.setScalar(.029);
      group.position.set(x, 1.096, z - .18);
      group.traverse(object => { if (object.isMesh) object.userData.shadowCaster = true; });
      models.push(group);
      const clickSurface = box(scene, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), x, 1.47, z, 4.76, 1.1, 2.92);
      clickSurface.userData.exhibit = plaque.userData.exhibit = index;
      tables[index] = { ...bounds, plaque, clickSurface, index };
    }
  }
  batchRepeatedMeshes(scene);
  batchRepeatedMeshes(exterior);
  scene.add(ceiling, exterior, ...models);
  scene.traverse(object => {
    if (!object.isMesh) return;
    object.castShadow = !!object.userData.shadowCaster;
    object.receiveShadow = !object.material.transparent;
  });
  // Keep the four lamps over the closest occupied row.
  function aimLights(z) {
    const row = Math.max(0, Math.min(3, Math.round((z - rowZ(0)) / 6.4)));
    for (const spot of tableLights) {
      spot.position.z = rowZ(row) + .6;
      spot.target.position.z = rowZ(row) - .12;
    }
  }
  function setNight(night) {
    scene.background.set(night ? '#192942' : '#dcebf1');
    sky.intensity = night ? .53 : 1.94;
    sun.intensity = night ? .13 : 2.45;
    fill.intensity = night ? .74 : .85;
    lighting.setNight(night);
    poolMaterial.opacity = night ? .55 : 0;
    for (const spot of tableLights) spot.intensity = night ? 94 : 0;
    // The illuminated prints stay readable, with a slight warm cast after dark.
    for (const panel of prints) panel.material.color.set(night ? '#fff8eb' : '#ffffff');
  }
  return {
    scene, tables, ceiling, exterior, setNight, aimLights, blockers, galleryPanels, benches,
    bounds: { x: 14.55, centerZ: 6, z: 23.65 },
    start: selectedRow < 0 ? { x: 0, z: 16.45, yaw: 0, pitch: -.018 } :
      { x: -4.25, z: rowZ(selectedRow) + 3.5, yaw: 0, pitch: -.29 },
    frame: { x: 0, z: 6, width: 34, depth: 53 },
    nearbyDistance: 3.55,
  };
}


export function makeHall(processImages) {
  if (assembly) return assemblyRoom(processImages);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e7edee');
  const mat = palette();
  const skyLight = new THREE.HemisphereLight('#f1f7ff', '#bdb3a1', 2.05);
  const key = new THREE.DirectionalLight('#fff3e3', 2.25);
  key.position.set(-26, 21, 8);
  key.castShadow = true;
  const shadowSize = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(key.shadow.camera, { left: -23, right: 23, top: 21, bottom: -21, near: 1, far: 66 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -.00035;
  key.shadow.normalBias = .042;
  key.shadow.radius = 3;
  const fill = new THREE.DirectionalLight('#fff7ec', .32);
  fill.position.set(5, 7, -11);
  scene.add(skyLight, key, fill);

  const floor = mat('#aaa59e');
  const tiles = concreteTiles();
  const wall = mat('#eeeae2');
  const reveal = mat('#d8d5ce', .73);
  const powderCoat = mat('#d9dcd8', .54);
  const hardware = mat('#8f9592', .44);
  const white = mat('#f3f0e9', .51);
  const boardEdge = mat('#b9a88d');
  const displayLight = new THREE.MeshBasicMaterial({ color: '#fff6e4', toneMapped: false });
  const spotlightLens = new THREE.MeshBasicMaterial({ color: '#fff1cb', toneMapped: false });
  const rows = Math.ceil(exhibits.length / 2);
  const roomW = 28;
  const roomD = Math.max(30, 12 + rows * 9);
  const wallZ = -roomD / 2;

  box(scene, floor, 0, -.165, 0, roomW, .33, roomD);
  const floorRows = Math.ceil(roomD / 3);
  const floorCols = Math.ceil(roomW / 3);
  const tileWidth = roomW / floorCols;
  const tileDepth = roomD / floorRows;
  for (let row = 0; row < floorRows; row += 1) {
    for (let col = 0; col < floorCols; col += 1) {
      const tile = tiles[(col * 3 + row) % tiles.length];
      box(scene, tile, (col + .5) * tileWidth - roomW / 2, -.024, (row + .5) * tileDepth - roomD / 2, tileWidth - .018, .058, tileDepth - .018);
    }
  }
  const compass = graphic(scene, 0, .021, 1.14, 2.9, 2.9, 384, 384, floorCompass, true);
  compass.rotation.x = -Math.PI / 2;

  box(scene, wall, 0, 2.7, wallZ, roomW, 5.4, .28);
  box(scene, wall, roomW / 2, 2.7, 0, .27, 5.4, roomD);
  box(scene, wall, 0, 2.7, -wallZ, roomW, 5.4, .28);
  box(scene, wall, -roomW / 2, .42, 0, .28, .84, roomD).userData.shadowCaster = true;
  box(scene, wall, -roomW / 2, 5.06, 0, .28, .70, roomD);
  const glazing = new THREE.MeshBasicMaterial({ color: '#e0eff3', transparent: true, opacity: .22, depthWrite: false });
  box(scene, glazing, -roomW / 2 - .15, 2.77, 0, .04, 3.98, roomD);
  for (let z = wallZ + 1.35; z < -wallZ; z += 3.35) {
    box(scene, powderCoat, -roomW / 2, 2.76, z, .22, 4.02, .14).userData.shadowCaster = true;
    box(scene, hardware, -roomW / 2 + .112, 2.76, z, .025, 3.91, .033);
  }
  for (const y of [.87, 2.10, 4.68]) {
    box(scene, powderCoat, -roomW / 2, y, 0, .23, .093, roomD).userData.shadowCaster = true;
  }
  box(scene, reveal, 13.83, .105, 0, .065, .21, roomD - .30);
  box(scene, reveal, 0, .105, wallZ + .17, roomW - .26, .21, .064);

  const counter = { x: -13.09, z: -.60, halfW: .70, halfD: 11.20 };
  box(scene, mat('#dfdcd3'), counter.x, .45, counter.z, 1.31, .88, 22.22);
  box(scene, white, counter.x, .92, counter.z, 1.40, .088, 22.40).userData.shadowCaster = true;
  for (let z = -11.15; z < 10.4; z += 2.57) {
    box(scene, reveal, counter.x + .662, .45, z, .016, .72, .022);
    box(scene, hardware, counter.x + .677, .71, z + .66, .040, .029, .17);
  }
  for (const z of [-10, -3.1, 5.9]) {
    box(scene, boardEdge, counter.x, .997, z, .80, .066, .56);
    box(scene, white, counter.x - .08, 1.041, z + .05, .62, .030, .46);
  }

  const exterior = new THREE.Group();
  const landscape = mat('#9aaead');
  box(exterior, landscape, -27, -.31, 0, 24, .55, roomD + 32);
  for (let z = wallZ - 5; z < -wallZ + 9; z += 7) {
    tree(exterior, mat, -19.7, z, 1.08, Math.round(z - wallZ + 15));
  }
  const distantWall = mat('#dce3e1');
  const distantGlass = mat('#a1b9c1');
  const occupiedWindows = new THREE.Group();
  const windowLight = new THREE.MeshBasicMaterial({ color: '#dbb77d', toneMapped: false });
  for (const [z, height] of [[-15, 12.7], [0, 16.8], [14, 11.6]]) {
    box(exterior, distantWall, -33, height / 2, z, 8.9, height, 11.6);
    for (let y = 1.8; y < height - 1; y += 2.05) {
      box(exterior, distantGlass, -28.54, y, z, .041, .96, 9.6);
      for (const offset of [-3.2, 0, 3.2]) {
        box(exterior, distantWall, -28.50, y, z + offset, .052, 1.02, .102);
        if ((Math.round(y + z + offset) % 4 + 4) % 4 === 1) {
          box(occupiedWindows, windowLight, -28.51, y, z + offset + 1.4, .085, .80, 1.66);
        }
      }
    }
  }
  const boards = [
    { x: 0, y: 2.96, w: 10.8, h: 3.72, pixels: [1280, 440], draw: ctx => studioTitle(ctx, processImages[3]) },
    { x: -9.06, y: 2.96, w: 6.20, h: 3.62, pixels: [960, 560], draw: geographyBoard },
    { x: 9.6, y: 2.96, w: 8.20, h: 3.19, pixels: [1440, 560], draw: ctx => processBoard(ctx, processImages) },
  ];
  const panelPrints = [];
  for (const { x, y, w, h, pixels, draw } of boards) {
    box(scene, reveal, x, y, wallZ + .22, w + .11, h + .11, .10);
    box(scene, white, x, y, wallZ + .276, w + .035, h + .034, .052);
    panelPrints.push(graphic(scene, x, y, wallZ + .308, w, h, ...pixels, draw));
  }
  const wallDisplays = [
    [-1.1, 6.28, 3.65, 960, comparisonBoard, hardware],
    [-8.7, 6.28, 3.65, 960, heightsBoard, white],
  ];
  for (const [z, width, height, pixels, graphicPaint, backing] of wallDisplays) {
    box(scene, backing, 13.79, 2.55, z, .15, height + .14, width + .14);
    const display = graphic(scene, 13.71, 2.55, z, width, height, pixels, 560, graphicPaint);
    display.rotation.y = -Math.PI / 2;
    panelPrints.push(display);
  }

  const ceiling = new THREE.Group();
  const ceilingFinish = new THREE.MeshBasicMaterial({ color: '#edeae1', toneMapped: false });
  box(ceiling, ceilingFinish, 0, 5.53, 0, roomW, .24, roomD);
  for (let z = wallZ + 2; z < -wallZ; z += 6.3) {
    box(ceiling, reveal, 0, 5.29, z, roomW, .25, .31);
  }
  for (const x of [-8.1, 0, 8.1]) {
    box(ceiling, powderCoat, x, 5.14, 0, .081, .055, roomD - 4.2);
    for (let z = wallZ + 3.5; z <= -wallZ - 2.5; z += 3.2) {
      mesh(ceiling, CYLINDER, white, x, 5.00, z, .086, .25, .086);
      mesh(ceiling, CYLINDER, displayLight, x, 4.871, z, .067, .022, .067);
    }
  }
  box(ceiling, displayLight, 0, 5.26, wallZ + .43, roomW * .88, .028, .081);

  const tables = exhibits.map((exhibit, index) => {
    const x = (index % 2 ? 1 : -1) * 5.16;
    const z = (rows - 1) * 4.5 - .5 - Math.floor(index / 2) * 9;
    const w = 6.12;
    const d = 3.82;
    const lightX = x - .35;
    const lightZ = z + .85;
    const lamp = new THREE.SpotLight('#fff0d6', 36, 8.0, .68, .69, 2);
    lamp.position.set(lightX, 4.72, lightZ);
    lamp.target.position.set(x, 1.13, z - .14);
    const spotMap = shadowSize === 2048 ? 512 : 256;
    lamp.shadow.mapSize.set(spotMap, spotMap);
    lamp.shadow.camera.near = .20;
    lamp.shadow.bias = -.00042;
    lamp.shadow.normalBias = .024;
    scene.add(lamp, lamp.target);
    mesh(ceiling, CYLINDER, powderCoat, lightX, 5.13, lightZ, .051, .53, .051);
    const housing = new THREE.Group();
    housing.position.set(lightX, 4.88, lightZ);
    housing.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), lamp.target.position.clone().sub(lamp.position).normalize());
    mesh(housing, CYLINDER, powderCoat, 0, 0, 0, .152, .33, .152);
    mesh(housing, CYLINDER, spotlightLens, 0, -.17, 0, .124, .027, .124);
    ceiling.add(housing);

    for (const dx of [-1, 1]) {
      const legX = x + dx * (w / 2 - .27);
      for (const dz of [-1, 1]) {
        const legZ = z + dz * (d / 2 - .22);
        box(scene, powderCoat, legX, .513, legZ, .11, 1.025, .11).userData.shadowCaster = true;
        box(scene, hardware, legX, .027, legZ, .115, .054, .115);
      }
      box(scene, powderCoat, legX, .158, z, .081, .077, d - .41).userData.shadowCaster = true;
    }
    box(scene, reveal, x, .976, z, w - .15, .078, d - .14).userData.shadowCaster = true;
    box(scene, white, x, 1.064, z, w, .107, d).userData.shadowCaster = true;
    box(scene, boardEdge, x, 1.137, z - .183, 5.06, .044, 2.76).userData.shadowCaster = true;

    const { group } = makeDistrict(exhibit, false, mat);
    group.traverse(object => {
      if (object.isMesh) object.userData.shadowCaster = true;
    });
    group.scale.setScalar(.036);
    group.position.set(x, 1.162, z - .183);
    const plaque = graphic(scene, x, 1.12, z + d / 2 - .284, 1.54, .438, 768, 256,
      ctx => tableLabel(ctx, exhibit));
    plaque.rotation.x = -Math.PI / 2;
    plaque.userData.exhibit = index;
    const clickSurface = box(scene, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), x, 1.53, z, w, 1.2, d + .25);
    clickSurface.userData.exhibit = index;
    return { x, z, halfW: w / 2, halfD: d / 2, plaque, clickSurface, index, model: group, lamp };
  });
  batchRepeatedMeshes(scene);
  batchRepeatedMeshes(exterior);
  exterior.add(occupiedWindows);
  scene.add(ceiling, exterior);
  for (const table of tables) scene.add(table.model);
  scene.traverse(object => {
    if (!object.isMesh) return;
    object.receiveShadow = !object.material.transparent && object.material !== displayLight && object.material !== spotlightLens;
    object.castShadow = !!object.userData.shadowCaster;
  });
  function setNight(night) {
    scene.background.set(night ? '#132239' : '#e7edee');
    skyLight.color.set(night ? '#a6bce0' : '#f1f7ff');
    skyLight.groundColor.set(night ? '#746d6b' : '#bdb3a1');
    skyLight.intensity = night ? .58 : 2.05;
    key.intensity = night ? .10 : 2.25;
    key.castShadow = !night;
    fill.intensity = night ? .70 : .32;
    fill.color.set(night ? '#ffe4be' : '#fff7ec');
    glazing.color.set(night ? '#2b4263' : '#e0eff3');
    distantGlass.color.set(night ? '#596675' : '#a1b9c1');
    ceilingFinish.color.set(night ? '#777972' : '#edeae1');
    displayLight.color.set(night ? '#ffe7b8' : '#fff6e4');
    spotlightLens.color.set(night ? '#ffd899' : '#fff1cb');
    occupiedWindows.visible = night;
    for (const print of panelPrints) print.material.color.set(night ? '#a9afba' : '#ffffff');
    for (const table of tables) {
      table.lamp.castShadow = night;
      table.lamp.intensity = night ? 105 : 36;
      table.plaque.material.color.set(night ? '#d2d5d6' : '#ffffff');
    }
  }
  setNight(false);
  return {
    scene, tables, ceiling, exterior,
    setNight,
    blockers: [...tables, counter], bounds: { x: roomW / 2 - .32, z: roomD / 2 - .32 },
    start: { x: 0, z: roomD / 2 - 2.4, yaw: 0, pitch: -.155 },
    frame: { x: 0, z: -1.35, width: roomW - 2.7, depth: roomD - 2.1 },
  };
}

export function makeStreet(exhibit) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d6e7e7');
  scene.fog = new THREE.Fog('#d6e7e7', 88, 234);
  const mat = palette();
  light(scene, true);
  const { group, blockers, bridges, signals } = makeDistrict(exhibit, true, mat);
  scene.add(group);
  box(scene, mat('#938f81'), 0, -.57, 0, 290, .55, 250);
  // Muted volumes beyond the site frame the student work from street level.
  for (let i = 0; i < 10; i += 1) {
    const x = -104 + i * 23;
    const h = 6 + (i * 13 % 23);
    const colour = ['#b7b4a8', '#aaaeb0', '#c4bbad'][i % 3];
    const material = facade(colour, 17, h, 'slab');
    const roof = mat(colour);
    box(scene, [material, material, roof, roof, material, material], x, h / 2, -SIZE.depth / 2 - 15 - (i % 3) * 6, 17, h, 12);
  }
  for (let i = -2; i <= 2; i += 1) {
    box(scene, mat('#aab6ab'), -SIZE.width / 2 - 13, 4, i * 24, 9, 8 + (i & 2), 18);
    tree(scene, mat, SIZE.width / 2 + 8, i * 15, 1.1, i + 2);
  }
  for (let i = 0; i < 7; i += 1) {
    const x = -75 + i * 25;
    const h = 6 + (i * 7 % 11);
    const colour = ['#aeb2a6', '#b9b3a3', '#b0b2a6'][i % 3];
    const windows = facade(colour, 18, h, i % 3 ? 'slab' : 'glass');
    const roof = mat(colour);
    const z = SIZE.depth / 2 + 18 + (i % 2) * 4;
    box(scene, [windows, windows, roof, roof, windows, windows], x, h / 2, z, 18, h, 12);
    tree(scene, mat, x + 2.3, SIZE.depth / 2 + 12.3, .93, i);
  }
  scene.traverse(item => {
    if (!item.isMesh) return;
    item.receiveShadow = true;
    item.castShadow = !!item.userData.shadowCaster;
  });
  const sky=scene.children.find(o=>o.isHemisphereLight);
  const [sun,fill]=scene.children.filter(o=>o.isDirectionalLight);
  const facades=new Set();
  scene.traverse(o=>{
    for(const m of Array.isArray(o.material)?o.material:[o.material]) if(m?.userData.windows) facades.add(m);
  });
  const presets={
    day:['#d6e7e7','#e1efff',1.85,'#fff0d8',2.47,.45,0,88,234],
    dusk:['#ffc399','#e6b9cc',1.26,'#ff9b52',2.8,.35,.39,56,186],
    night:['#101f42','#9ab6ea',.99,'#9abaff',.68,.24,1.12,36,145],
    rain:['#8397a7','#c9ddea',1.18,'#d1e2eb',.65,.31,.16,14,91],
  };
  let rain;
  function setWeather(mode) {
    const [horizon,ambient,strength,key,power,rim,glow,near,far]=presets[mode];
    scene.background.set(horizon); scene.fog.color.set(horizon);
    scene.fog.near=near;scene.fog.far=far;
    sky.color.set(ambient);sky.intensity=strength;
    sky.groundColor.set(mode==='night'?'#576685':'#a2967e');
    sun.position.y=mode==='dusk'?32:113;
    sun.color.set(key);sun.intensity=power;fill.intensity=rim;
    for(const m of facades) {
      if(glow && !m.emissiveMap) m.userData.windows();
      m.emissive.setScalar(glow);
    }
    if(mode==='rain' && !rain) {
      const n=matchMedia('(pointer:coarse)').matches?450:1000;
      const vertices=new Float32Array(n*6);
      for(let i=0;i<vertices.length;i+=6) {
        vertices[i]=Math.random()*42-21;
        vertices[i+1]=Math.random()*15;
        vertices[i+2]=Math.random()*42-21;
        vertices[i+3]=vertices[i]+.045;
        vertices[i+4]=vertices[i+1]-.42;
        vertices[i+5]=vertices[i+2];
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));
      rain=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xe8f6ff,transparent:true,opacity:.48,depthWrite:false}));
      rain.frustumCulled=false;
      scene.add(rain);
    }
    if(rain)rain.visible=mode==='rain';
  }
  function rainfall(dt,pose) {
    if(!rain?.visible)return;
    rain.position.set(pose.x,0,pose.z);
    const position=rain.geometry.attributes.position, a=position.array;
    for(let i=1;i<a.length;i+=6){
      a[i]=(a[i]+15-dt*13)%15;
      a[i+3]=a[i]-.42;
    }
    position.needsUpdate=true;
  }
  const [x, z] = world(...exhibit.start);
  return {
    setWeather,rainfall,bridges,signals,
    scene, tables: [], blockers, bounds: { x: SIZE.width / 2 - .4, z: SIZE.depth / 2 - .4 },
    start: { x, z, yaw: exhibit.start[2], pitch: .045 },
    frame: { x: 0, z: 0, width: SIZE.width, depth: SIZE.depth },
  };
}

export function disposeScene(scene) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  scene.traverse(object => {
    if (object.isLight) object.shadow?.dispose();
    if (!object.isMesh && !object.isLineSegments) return;
    if (object.isInstancedMesh) object.dispose();
    if (!shared.has(object.geometry)) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      if(material.emissiveMap) textures.add(material.emissiveMap);
      if (material.map) textures.add(material.map);
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}
