import * as THREE from '../vendor/three.module.min.js';
import { makeAvatar, residentsCount } from './avatar.js';
import { alongRoad } from './road-network.js?v=46';
import { passable } from './navigation.js';

export function makeCar(colour, bus = false) {
  const group = new THREE.Group();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const tyre = new THREE.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2);
  const mat = (color, roughness = .56) => new THREE.MeshStandardMaterial({ color, roughness });
  const body = mat(bus ? '#dfd9bb' : colour, .29);
  const top = mat(colour, .35);
  const trim = mat('#252e30');
  const tyreMat = mat('#242829', .91);
  const hub = mat('#a5aba7');
  const glass = mat('#4a6973', .32);
  const lights = new THREE.MeshBasicMaterial({ color: '#fff0c4' });
  const tail = new THREE.MeshBasicMaterial({ color: '#d24f46' });
  const plate = mat('#dedac8');
  const rearPlate = mat('#d1ae60');
  const w = bus ? 2.02 : 1.72;
  const d = bus ? 5.25 : 3.65;
  const h = bus ? 2.28 : 1.43;

  function part(material, x, y, z, sx, sy, sz, geometry = cube) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
    return mesh;
  }

  if (bus) part(body, 0, .605, 0, w, .82, d);
  else {
    const outline = new THREE.Shape([
      new THREE.Vector2(-.5, -.37), new THREE.Vector2(-.37, -.5), new THREE.Vector2(.37, -.5), new THREE.Vector2(.5, -.37),
      new THREE.Vector2(.5, .41), new THREE.Vector2(.39, .5), new THREE.Vector2(-.39, .5), new THREE.Vector2(-.5, .41),
    ]);
    const shell = new THREE.ExtrudeGeometry(outline, { depth: .53, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .021, bevelThickness: .041 });
    shell.rotateX(-Math.PI / 2);
    part(body, 0, .35, 0, w * .96, 1, d * .96, shell);
  }
  part(trim, 0, .34, 0, w * 1.01, .15, d * 1.004);
  const cabinDepth = bus ? d * .94 : d * .59;
  const cabinY = bus ? 1.57 : 1.14;
  part(bus ? body : trim, 0, cabinY, bus ? 0 : .23, w * .91, bus ? 1.17 : .49, cabinDepth);
  part(top, 0, h, bus ? 0 : .27, w * .89, bus ? .22 : .11, cabinDepth * .96);
  for (const side of [-1, 1]) {
    part(glass, side * w * .457, cabinY, bus ? 0 : .25, .014, bus ? .62 : .37, cabinDepth * .89);
    for (const frame of bus ? [-1.16, -.38, .45, 1.18] : [.28]) part(trim, side * w * .465, cabinY, frame, .022, bus ? .64 : .4, .06);
    part(lights, side * w * .345, .66, -d / 2 - .015, .27, .17, .035);
    part(tail, side * w * .345, .67, d / 2 + .015, .26, .13, .036);
    for (const axle of [-1, 1]) {
      part(tyreMat, side * w * .44, .31, axle * d * .323, .24, .30, .30, tyre);
      part(hub, side * w * .51, .31, axle * d * .323, .03, .153, .153, tyre);
    }
  }
  for (const side of [-1, 1]) {
    part(glass, 0, cabinY, (bus ? 0 : .25) + side * (cabinDepth / 2 + .006), w * .79, bus ? .65 : .41, .016);
    part(side === 1 ? rearPlate : plate, 0, .47, side * (d / 2 + .03), .34, .12, .02);
  }
  const shadow = part(new THREE.MeshBasicMaterial({ color: '#2c342f', transparent: true, opacity: .33, depthWrite: false }), 0, .015, 0, w * .99, .015, d * .99);
  shadow.renderOrder = 1;
  return group;
}

import { stopForLight, bridgeRoute } from './walkways.js';
export function createTraffic(scene, paths, bounds, blockers, start, signals=[], bridges=[]) {
  let time=0;
  const ordered = [...paths].sort((a, b) => b.length - a.length);
  const vehicleRoutes = ordered.slice(0, 3);
  const residents = [];
  const vehicles = [];
  for (const [i, path] of vehicleRoutes.entries()) {
    const car = makeCar(['#8d3e37', '#4d7774', '#758197'][i], i === 1);
    scene.add(car);
    vehicles.push({ car, path, travelled: path.length * [.17, .41, .67][i], speed: i === 1 ? 4.7 : 6.3 });
  }
  for (let i = 0; i < residentsCount; i += 1) {
    const path = ordered[i % ordered.length];
    const person = makeAvatar({ index: i });
    scene.add(person.group, person.shadow);
    residents.push({ bridge: bridges[i], person, path, travelled: path.length * (.12 + .11 * i), speed: .75 + i % 3 * .17, side: i % 2 ? -1 : 1 });
  }

  // Place a neighbour within sight of the entrance, clear of the walking line.
  const neighbour = makeAvatar({ index: 1 });
  for (const turn of [.42, -.42, .2, -.2, 0, .7, -.7]) {
    const bearing = start.yaw + turn;
    const x = start.x + Math.sin(bearing) * 3.15;
    const z = start.z - Math.cos(bearing) * 3.15;
    if (!passable(bounds, blockers, x, z, .4)) continue;
    neighbour.pose(x, z, bearing + Math.PI, .31, 0, false);
    scene.add(neighbour.group, neighbour.shadow);
    residents.push({ person: neighbour });
    break;
  }

  let speaker = -1;
  function nearest(pose) {
    let best = 3.65;
    let found = -1;
    for (const [index, item] of residents.entries()) {
      const { group } = item.person;
      if (!group.visible || Math.abs((pose.lift||0)-(item.lift||0))>1) continue;
      const dx = group.position.x - pose.x;
      const dz = group.position.z - pose.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= best) continue;
      if (index !== speaker && dx * Math.sin(pose.yaw) - dz * Math.cos(pose.yaw) < distance * .25) continue;
      if (speaker === index) return index;
      best = distance;
      found = index;
    }
    return found;
  }
  function step(seconds, driver) {
    time+=seconds;
    for(const signal of signals)signal.update(time);
    for (const item of vehicles) {
      const before = alongRoad(item.path, item.travelled, item.path.width * .22);
      const ahead = alongRoad(item.path, item.travelled + item.speed * 1.05, item.path.width * .22);
      const blocked = stopForLight(signals,before) || driver && Math.hypot(driver.x - ahead.x, driver.z - ahead.z) < 3.2;
      if (!blocked) item.travelled += seconds * item.speed;
      const position = blocked ? before : alongRoad(item.path, item.travelled, item.path.width * .22);
      item.car.position.set(position.x, .29, position.z);
      item.car.rotation.y = -position.yaw;
      item.car.visible = passable(bounds, blockers, position.x, position.z, .84);
    }
    for (const [index, item] of residents.entries()) {
      if (!item.path || index === speaker) continue;
      item.travelled += seconds * item.speed;
      if (item.bridge) {
        const p=bridgeRoute(item.bridge,item.travelled);
        item.lift=p.lift;
        item.person.pose(p.x,p.z,p.yaw,.31+p.lift,item.travelled*5.6,seconds>0);
        continue;
      }
      let position = alongRoad(item.path, item.travelled, item.side * (item.path.width / 2 + .62));
      if (!passable(bounds, blockers, position.x, position.z, .29)) {
        position = alongRoad(item.path, item.travelled, -item.side * (item.path.width / 2 + .62));
      }
      const allowed = passable(bounds, blockers, position.x, position.z, .29);
      item.person.group.visible = allowed;
      item.person.shadow.visible = allowed;
      if (allowed) item.person.pose(position.x, position.z, position.yaw, .31, item.travelled * 5.6, seconds > 0);
    }
  }
  step(0);
  return {
    step, vehicles, nearest,
    talk(index, pose) {
      speaker = index;
      if (speaker < 0) return;
      const person = residents[index].person;
      const { x, z } = person.group.position;
      person.pose(x, z, Math.atan2(pose.x - x, z - pose.z), .31+(residents[index].lift||0), 0, false);
    },
  };
}
