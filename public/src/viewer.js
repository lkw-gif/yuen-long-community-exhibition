import { createHunt } from './hunt.js?v=46';
import { stepBridge } from './walkways.js';
import { createPeers } from './peers.js?v=46';
import { guide } from './guide.js?v=46';
import { drawPlan } from './hall-graphics.js?v=46';
import { SIZE } from './exhibits.js?v=46';
import { studentCount } from './making.js';
import * as THREE from '../vendor/three.module.min.js';
import { disposeScene, makeHall, makeStreet } from './scenes.js?v=46';
import { nearbyBench, move, passable, WALK_SPEED } from './navigation.js';
import { makeVisitor, durations } from './visitor.js?v=38';
import { nearestRoad, roadPaths } from './road-network.js?v=46';
import { createTraffic, makeCar } from './traffic.js?v=46';

const EYE_HEIGHT = 1.65;
const directionFromKey = new Map([
  ['w', 'forward'], ['arrowup', 'forward'], ['s', 'back'], ['arrowdown', 'back'],
  ['a', 'left'], ['arrowleft', 'left'], ['d', 'right'], ['arrowright', 'right'],
  ['q', 'turn-left'], ['e', 'turn-right'],
]);

export function createViewer(viewport, events, processImages) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  const mobile = matchMedia('(any-pointer: coarse)').matches;
  const normalRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(normalRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.prepend(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(62, 1, .045, 330);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const held = new Map();
  const joystick = viewport.querySelector('.joystick');
  const stick = { forward: 0, strafe: 0 };
  let steeringPointer;
  let driveLook = 0;
  const bindings = new AbortController();
  let state;
  let pose, target;
  let weather='day';
  function track(teacher,slot) {
    target=null;
    if(!teacher)return;
    pose.lift=0;
    for(let i=0;i<18;i++) {
      const a=teacher.yaw+((slot+i)%6-2.5)*.43;
      const d=2.2+Math.floor((slot+i)%18/6)*1.15;
      const x=teacher.x-d*Math.sin(a),z=teacher.z+d*Math.cos(a);
      if(passable(state.bounds,state.blockers,x,z,.35)){
        target={x,z,yaw:teacher.yaw}; break;
      }
    }
    target??={x:teacher.x,z:teacher.z,yaw:teacher.yaw};
    schedule();
  }
  function approach(dt) {
    const dx=target.x-pose.x,dz=target.z-pose.z;
    const distance=Math.hypot(dx,dz);
    const delta=target.yaw-pose.yaw;
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
    const blend=1-Math.exp(-dt*6);
    const x=pose.x+dx*blend,z=pose.z+dz*blend;
    moving=distance>.04;
    if(moving) {
      direction=Math.atan2(dx,-dz);
      gait+=Math.min(distance*blend*4.35,dt*12.8);
    }
    if(distance>8 || !passable(state.bounds,state.blockers,x,z,.35)) Object.assign(pose,target);
    else Object.assign(pose,{x,z,yaw:pose.yaw+turn*blend});
    if(!moving && Math.abs(turn)<.01)target=null;
  }
  let inStreet = false;
  let overview = false;
  let follow = false;
  let avatar;
  let appearance = {};
  const peers = createPeers();
  let playerCar;
  let paths;
  let traffic, hunt;
  let neighbour = -1;
  let driving = false;
  let animateStreet = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let gait = 0, front = false;
  let direction = 0;
  let idleTimer;
  let previousDraw = 0;
  let tableLift = 0;
  let seatTransition;
  let moving = false;
  let hallNight = false;
  let azimuth = .13;
  let zoom = 1;
  let dragging;
  let last = 0;
  let request = 0;
  let lastNearby = -2;
  let standingPose;
  let tour;
  let tourWake;
  const map = viewport.querySelector('#street-map');
  const marker = map.querySelector('i');
  function stopTour() {
    if (!tour) return;
    clearTimeout(tourWake);
    tour = null;
    events.tour(null);
    schedule();
  }
  function startTour() {
    if (inStreet) return;
    reset();
    tour = guide(state, pose, events.tour);
    schedule();
  }
  function updateMap() {
    // Match the 2.5% horizontal inset in drawPlan (same pixel inset on both axes).
    const x = 50 + 95 * pose.x / SIZE.width;
    const z = 50 + (100 - 5 * SIZE.width / SIZE.depth) * pose.z / SIZE.depth;
    marker.style.left = x + '%';
    marker.style.top = z + '%';
    marker.style.transform = 'translate(-50%,-50%) rotate(' + pose.yaw + 'rad)';
  }
  let lastSeatAction;
  let wasSeated = false;

  function seatAction() {
    if (tour || overview || !state.benches) return null;
    if (standingPose) return 'stand';
    return nearbyBench(state.benches, pose) ? 'sit' : null;
  }

  function toggleSeat() {
    const action = seatAction();
    if (!action) return;
    resetInput();
    const origin = { ...pose };
    if (standingPose) {
      pose = standingPose;
      standingPose = undefined;
    } else {
      const bench = nearbyBench(state.benches, pose);
      standingPose = pose;
      const reach = bench.halfW - .34;
      const x = THREE.MathUtils.clamp(pose.x, bench.x - reach, bench.x + reach);
      pose = { x, z: bench.z + .16, yaw: Math.PI, pitch: .24 };
    }
    front = false;
    if (!reducedMotion) seatTransition = { origin, start: performance.now() };
    updateNearby();
    schedule();
  }
  let suspended = false;

  const on = (target, type, handler, options) => target.addEventListener(type, handler, { ...options, signal: bindings.signal });

  function schedule() {
    if (!request && !suspended) request = requestAnimationFrame(frame);
  }

  let action = '', actionStart = 0;
  function gesture(next) {
    action = next === action ? '' : next;
    actionStart = performance.now();
    events.gesture?.(action);
    schedule();
  }
  function positionCamera(now = performance.now()) {
    const dt = Math.min(.1, Math.max(.001, (now - previousDraw)/1000));
    previousDraw = now;
    let px = pose.x, pz = pose.z, yaw = pose.yaw, pitch = pose.pitch;
    if (seatTransition) {
      const t = THREE.MathUtils.clamp((now-seatTransition.start)/570,0,1);
      const s = t*t*(3-2*t);
      const {origin} = seatTransition;
      px = THREE.MathUtils.lerp(origin.x,px,s);
      pz = THREE.MathUtils.lerp(origin.z,pz,s);
      const delta = yaw-origin.yaw;
      yaw = origin.yaw + Math.atan2(Math.sin(delta),Math.cos(delta))*s;
      pitch = THREE.MathUtils.lerp(origin.pitch,pitch,s);
      if (t >= 1) seatTransition = undefined;
    }
    const age = Math.max(0,now-actionStart)/1000;
    if (action && (moving || !follow || standingPose || tour || age >= durations[action])) gesture('');
    if (state.ceiling) state.ceiling.visible = !overview;
    if (state.exterior) state.exterior.visible = !overview;
    avatar.group.visible = follow;
    avatar.shadow.visible = follow;
    if (playerCar) playerCar.visible = driving;
    if (follow) {
      const atTable = state.tables.some(table => {
        const dx = table.x - px, dz = table.z - pz;
        return Math.abs(dx) < table.halfW + 1 && Math.abs(dz) < table.halfD + 1.85 &&
          dx*Math.sin(yaw) - dz*Math.cos(yaw) > 0;
      });
      const desiredLift = atTable && !front ? 1 : 0;
      tableLift = reducedMotion ? desiredLift : THREE.MathUtils.damp(tableLift, desiredLift, 6, dt);
      avatar.pose({x:px, z:pz, yaw:standingPose ? Math.PI : moving ? direction : yaw,
        floor:inStreet ? .30 + (pose.lift||0) : .014, dt, phase:gait, walking:moving, atTable, action, age,
        seated:!!standingPose, look:standingPose ? yaw-Math.PI : 0, time:now/1000});
    }
    if (standingPose && !overview) {
      if (follow) {
        camera.position.set(px - Math.sin(yaw) * 3.15, 2.02, pz + Math.cos(yaw) * 3.15);
      } else camera.position.set(px, 1.36, pz);
      camera.rotation.set(follow ? pitch - .17 : pitch, -yaw, 0, 'YXZ');
      return;
    }
    if (follow || driving) {
      const floor = inStreet ? .30 + (pose.lift||0) : .014;
      if (driving) {
        playerCar.position.set(pose.x, floor, pose.z);
        playerCar.rotation.y = -pose.yaw;
      }
      const cameraYaw = yaw + (driving ? driveLook : front ? Math.PI : 0);
      const backwardsX = -Math.sin(cameraYaw);
      const backwardsZ = Math.cos(cameraYaw);
      const distance = driving ? 6.7 : front ? 2.85 : inStreet ? 3.8 : 3.35;
      let offset = .36;
      for (; offset < distance; offset += .18) {
        if (!seatTransition && !passable(state.bounds, state.blockers, px + backwardsX * (offset + .18), pz + backwardsZ * (offset + .18), .15)) break;
      }
      const x = THREE.MathUtils.clamp(px + backwardsX * offset, -state.bounds.x, state.bounds.x);
      const z = THREE.MathUtils.clamp(pz + backwardsZ * offset, (state.bounds.centerZ ?? 0) - state.bounds.z, (state.bounds.centerZ ?? 0) + state.bounds.z);
      if (driving) {
        camera.position.set(x, floor + 2.68 + offset * .27, z);
        camera.lookAt(px - backwardsX * 1.8, floor + 1.43 + pitch * 2.2, pz - backwardsZ * 1.8);
      } else if (front) {
        camera.position.set(x, floor + 1.42 + Math.max(0,2.25-offset)*.54, z);
        camera.lookAt(px, floor + 1.01, pz);
      } else {
        const target = 1.45;
        camera.position.set(x, floor + (2.19 + tableLift * 1.16) + Math.max(0,2.4-offset)*.7, z);
        camera.lookAt(px - backwardsX*target, floor + (1.18+pitch*1.7+tableLift*.42), pz - backwardsZ*target);
      }
    } else if (!overview) {
      camera.position.set(px, EYE_HEIGHT + (inStreet ? .30+(pose.lift||0) : .29), pz);
      camera.rotation.set(pitch, -yaw, 0, 'YXZ');
    } else {
      const { width, depth, x, z } = state.frame;
      const horizontal = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      const span = Math.max(width / (2 * Math.tan(horizontal / 2)), depth / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * 1.19 * zoom;
      const orbit = span * (inStreet ? .59 : .46);
      camera.position.set(x + Math.sin(azimuth) * orbit, span * .98, z + Math.cos(azimuth) * orbit);
      camera.lookAt(x, inStreet ? 6 : .68, z);
    }
    camera.updateMatrixWorld();
  }

  function releaseLook() {
    const id = dragging?.id;
    dragging = undefined;
    viewport.dataset.dragging = 'false';
    if (id !== undefined && viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
  }

  function releaseStick() {
    const id = steeringPointer;
    steeringPointer = undefined;
    stick.forward = stick.strafe = 0;
    joystick.dataset.active = 'false';
    joystick.style.removeProperty('--stick-x');
    joystick.style.removeProperty('--stick-y');
    if (id !== undefined && joystick.hasPointerCapture(id)) joystick.releasePointerCapture(id);
  }

  function resetInput() {
    held.clear();
    releaseLook();
    releaseStick();
    last = 0;
    moving = false;
  }

  const stage = viewport.closest('.stage');
  const rotated = () => stage?.dataset.rotated === 'true';

  function localPointer(element, event) {
    const rect = element.getBoundingClientRect();
    if (rotated()) {
      return { x: event.clientY - rect.top, y: rect.right - event.clientX, width: rect.height, height: rect.width };
    }
    return { x: event.clientX - rect.left, y: event.clientY - rect.top, width: rect.width, height: rect.height };
  }

  function readStick(event) {
    const point = localPointer(joystick, event);
    const radius = point.width * .28;
    const x = point.x - point.width / 2;
    const y = point.y - point.height / 2;
    const length = Math.hypot(x, y);
    const reach = Math.min(length / radius, 1);
    const strength = Math.max(0, (reach - .14) / .86);
    const directionX = length ? x / length : 0;
    const directionY = length ? y / length : 0;
    stick.forward = -directionY * strength;
    stick.strafe = directionX * strength;
    joystick.style.setProperty('--stick-x', `${directionX * reach * radius}px`);
    joystick.style.setProperty('--stick-y', `${directionY * reach * radius}px`);
    schedule();
  }

  function navigate(elapsed) {
    const actions = new Set(held.values());
    const strength = direction => actions.has(direction) ? 1 : 0;
    const turn = strength('turn-right') - strength('turn-left');
    if (overview) {
      azimuth += turn * elapsed * 1.27;
      return;
    }
    if (standingPose) {
      pose.yaw = THREE.MathUtils.clamp(pose.yaw + turn * elapsed * 1.72, Math.PI - 1.5, Math.PI + 1.5);
      return;
    }
    const forward = strength('forward') - strength('back') + stick.forward;
    const strafe = strength('right') - strength('left') + stick.strafe;
    if (driving) {
      const throttle = THREE.MathUtils.clamp(forward, -1, 1);
      const steer = THREE.MathUtils.clamp(strafe + turn, -1, 1);
      driveCar(throttle, steer, elapsed);
      return;
    }
    pose.yaw += turn * elapsed * 1.72;
    const beforeX = pose.x;
    const beforeZ = pose.z;
    move(pose, forward, strafe,
      elapsed * WALK_SPEED[inStreet ? 'street' : 'hall'], state.bounds, state.blockers, .31);
    if(state.bridges?.length)stepBridge(pose,state.bridges,beforeX,beforeZ);
    const walked = Math.hypot(pose.x - beforeX, pose.z - beforeZ);
    moving = walked > .001;
    if (moving) direction = Math.atan2(pose.x-beforeX, beforeZ-pose.z);
    gait += Math.min(walked*4.35, elapsed*12.8);
  }

  function driveCar(throttle, steer, elapsed) {
    if (steer) pose.yaw += steer * elapsed * 1.18 * (throttle < 0 ? -1 : 1);
    if (!throttle) return;
    const speed = throttle > 0 ? 7.8 : 3.4;
    const x = pose.x + Math.sin(pose.yaw) * throttle * elapsed * speed;
    const z = pose.z - Math.cos(pose.yaw) * throttle * elapsed * speed;
    const road = nearestRoad(paths, x, z);
    if (road.distance > road.width / 2 - .65 || !passable(state.bounds, state.blockers, x, z, .91)) return;
    if (traffic.vehicles.some(({ car }) => car.visible && Math.hypot(car.position.x - x, car.position.z - z) < 2.7 &&
      Math.hypot(car.position.x - x, car.position.z - z) < Math.hypot(car.position.x - pose.x, car.position.z - pose.z))) return;
    pose.x = x;
    pose.z = z;
  }

  function updateNearby() {
    const closest = traffic && !driving && !overview && !front ? traffic.nearest(pose) : -1;
    if (closest !== neighbour) {
      neighbour = closest;
      traffic?.talk(-1, pose);
      events.neighbour(closest);
    }
    const action = seatAction();
    if (action !== lastSeatAction || wasSeated !== !!standingPose) {
      wasSeated = !!standingPose;
      lastSeatAction = action;
      events.seat(action, !!standingPose);
    }
    let next = -1;
    let best = state.nearbyDistance ?? 5.3;
    if (!overview) {
      for (const table of state.tables) {
        const distance = Math.hypot(pose.x - table.x, pose.z - table.z);
        if (distance < best) {
          best = distance;
          next = table.index;
        }
      }
    }
    if (next !== lastNearby) {
      lastNearby = next;
      events.nearby(next);
    }
  }

  function frame(now) {
    request = 0;
    clearTimeout(tourWake);
    clearTimeout(idleTimer);
    const touring = tour && !tour.paused && !document.hidden && !document.querySelector('dialog[open]');
    const receivingInput = held.size > 0 || stick.forward !== 0 || stick.strafe !== 0;
    if (mobile && peers.crowded && last && now-last < 30) {
      schedule();
      return;
    }
    if (!dragging && !receivingInput && traffic && animateStreet && last && now - last < 27) {
      schedule();
      return;
    }
    const elapsed = last ? Math.min(.041, (now - last) / 1000) : 1 / 60;
    const prevX = pose.x, prevZ = pose.z;
    if (touring) {
      if (!tour.advance(last ? Math.min(.25, (now - last) / 1000) : elapsed)) stopTour();
    } else if(target && !standingPose && !overview && !driving) approach(elapsed);
    else if (receivingInput) navigate(elapsed);
    else moving = false;
    if (inStreet) updateMap();
    hunt?.step(animateStreet ? elapsed : 0,pose,!driving && !overview);
    if (!driving && !overview && !standingPose) {
      const walked = Math.hypot(pose.x - prevX, pose.z - prevZ);
      if (walked > .001 && walked < 1.6) events.walk(walked);
    }
    if (traffic && animateStreet) traffic.step(elapsed, driving ? pose : undefined);
    positionCamera(now);
    peers.draw(now, elapsed, inStreet, camera);
    state.rainfall?.(reducedMotion?0:elapsed,pose);
    state.aimLights?.(camera.position.z);
    renderer.render(state.scene, camera);
    events.heading(overview ? azimuth : pose.yaw);
    updateNearby();
    const active = (!!target && !standingPose && !overview && !driving && !tour) || (inStreet && weather==='rain' && !reducedMotion) || !!action || (peers.active && !document.hidden) || touring || receivingInput || (traffic && animateStreet && !document.hidden);
    last = active ? now : 0;
    if (touring && tour?.resting) tourWake = setTimeout(schedule, 200);
    else if (active || seatTransition) schedule();
    else if (follow && !reducedMotion && !document.hidden && !document.querySelector('dialog[open]')) {
      idleTimer = setTimeout(schedule, 66);
    }
  }

  function resize() {
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1.2 ? 75 : 62;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    schedule();
  }

  function load(exhibit) {
    if (action) gesture('');
    neighbour = -1;
    events.neighbour(-1);
    const scene = exhibit ? makeStreet(exhibit) : makeHall(processImages);
    peers.clear();
    if (mobile && renderer.getPixelRatio() !== normalRatio) renderer.setPixelRatio(normalRatio);
    if (state) disposeScene(state.scene);
    state = scene;
    state.setWeather?.(weather);
    state.setNight?.(hallNight);
    avatar = makeVisitor(appearance);
    state.scene.add(avatar.group, avatar.shadow);
    inStreet = !!exhibit;
    map.hidden = !inStreet;
    if (exhibit) {
      const canvas = map.querySelector('canvas');
      drawPlan(canvas.getContext('2d'), exhibit, canvas.width, canvas.height);
    }
    paths = exhibit ? roadPaths(exhibit) : undefined;
    traffic = paths ? createTraffic(state.scene, paths, state.bounds, state.blockers, state.start, state.signals, state.bridges) : undefined;
    hunt?.close();
    hunt=exhibit ? createHunt(viewport,state,exhibit,schedule) : null;
    playerCar = exhibit ? makeCar('#386b83') : undefined;
    if (playerCar) state.scene.add(playerCar);
    renderer.shadowMap.needsUpdate = true;
    reset();
  }

  function reset() {
    target=null;
    if (action) gesture('');
    stopTour();
    resetInput();
    standingPose = undefined;
    seatTransition = undefined;
    front = false;
    tableLift = 0;
    pose = { ...state.start };
    overview = false;
    follow = false;
    driving = false;
    azimuth = .13;
    zoom = 1;
    driveLook = 0;
    schedule();
  }

  function focusTable(index) {
    stopTour();
    const table = state.tables[index];
    if (!table) return;
    resetInput();
    overview = false;
    standingPose = undefined;
    seatTransition = undefined;
    pose = { x: table.x, z: table.z + table.halfD + 1.15, yaw: 0, pitch: -.20 };
    schedule();
  }

  function selectTable(event) {
    const point = localPointer(viewport, event);
    pointer.set(point.x / point.width * 2 - 1, 1 - point.y / point.height * 2);
    ray.setFromCamera(pointer, camera);
    const candidates = state.tables.flatMap(table => [table.plaque, table.clickSurface]);
    if (state.galleryPanels) candidates.push(...state.galleryPanels);
    const [hit] = ray.intersectObjects(candidates, false);
    if (!hit) return;
    const { record, exhibit } = hit.object.userData;
    if (record === undefined) events.select(exhibit);
    else {
      const offset = record >= studentCount ? Number(hit.uv.x > .5) :
        Math.min(2, Math.floor(hit.uv.x * 3)) + (hit.uv.y < .48 ? 3 : 0);
      events.openRecord(record + offset);
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  on(joystick, 'pointerdown', event => {
    if (event.button !== 0 || suspended || overview || steeringPointer !== undefined) return;
    event.preventDefault();
    viewport.focus({ preventScroll: true });
    joystick.setPointerCapture(event.pointerId);
    steeringPointer = event.pointerId;
    joystick.dataset.active = 'true';
    readStick(event);
  });
  on(joystick, 'pointermove', event => {
    if (event.pointerId === steeringPointer) readStick(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    on(joystick, type, event => {
      if (event.pointerId !== steeringPointer) return;
      releaseStick();
      schedule();
    });
  }
  on(viewport, 'pointerdown', event => {
    if (event.target.closest('button, .joystick, #guide-bar') || event.button !== 0 || suspended || dragging) return;
    viewport.focus({ preventScroll: true });
    viewport.setPointerCapture(event.pointerId);
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
    viewport.dataset.dragging = 'true';
  });
  on(viewport, 'pointermove', event => {
    if (dragging?.id !== event.pointerId) return;
    const screenDX = event.clientX - dragging.x;
    const screenDY = event.clientY - dragging.y;
    const dx = rotated() ? screenDY : screenDX;
    const dy = rotated() ? -screenDX : screenDY;
    dragging.travel += Math.abs(dx) + Math.abs(dy);
    dragging.x = event.clientX;
    dragging.y = event.clientY;
    const finger = event.pointerType !== 'mouse';
    if (dragging.travel < (finger ? 2 : 5)) return;
    const sensitivity = finger ? THREE.MathUtils.clamp(5.4 / viewport.clientWidth, .0055, .011) : .0041;
    const turn = dx * sensitivity;
    stopTour();
    if (overview) azimuth -= finger ? turn : dx * .006;
    else {
      if (driving) driveLook = THREE.MathUtils.clamp(driveLook + turn, -1.65, 1.65);
      else if (standingPose) pose.yaw = THREE.MathUtils.clamp(pose.yaw + turn, Math.PI - 1.5, Math.PI + 1.5);
      else pose.yaw += turn;
      pose.pitch = THREE.MathUtils.clamp(pose.pitch - dy * (finger ? sensitivity * .78 : .004), -1.2, 1.2);
    }
    schedule();
  });
  on(viewport, 'pointerup', event => {
    if (dragging?.id !== event.pointerId) return;
    const tapped = dragging.travel < (event.pointerType === 'mouse' ? 5 : 2) && state.tables.length && steeringPointer === undefined;
    releaseLook();
    if (tapped) selectTable(event);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    on(viewport, type, event => {
      if (event.pointerId === dragging?.id) releaseLook();
    });
  }
  on(viewport, 'wheel', event => {
    if (!overview || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom + Math.sign(event.deltaY) * .085, .63, 1.55);
    schedule();
  }, { passive: false });
  on(window, 'keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey || suspended || document.querySelector('dialog[open]')) return;
    if (event.target !== viewport && event.target !== document.body) return;
    const key = event.key.toLowerCase();
    const direction = directionFromKey.get(key);
    if (direction) {
      stopTour();
      if (standingPose && !direction.startsWith('turn-')) { event.preventDefault(); return; }
      if (overview && !direction.startsWith('turn-')) return;
      event.preventDefault();
      held.set(key, direction);
      schedule();
    } else if (key === 'enter' && seatAction() && event.target === viewport) {
      event.preventDefault();
      if (!event.repeat) toggleSeat();
    } else if (key === 'enter' && lastNearby >= 0 && event.target === viewport) {
      event.preventDefault();
      events.select(lastNearby);
    }
  });
  on(window, 'keyup', event => { if (held.delete(event.key.toLowerCase())) schedule(); });
  on(window, 'blur', resetInput);
  on(document, 'visibilitychange', () => { if (document.hidden) resetInput(); else schedule(); });
  on(viewport, 'focusout', event => { if (!viewport.contains(event.relatedTarget)) resetInput(); });
  on(renderer.domElement, 'webglcontextlost', event => {
    event.preventDefault();
    suspended = true;
    resetInput();
    events.fail();
  });

  try {
    load();
    resize();
    resizeObserver.observe(viewport);
    positionCamera();
    state.aimLights?.(camera.position.z);
    renderer.render(state.scene, camera);
  } catch (error) {
    destroy();
    throw error;
  }

  function destroy() {
    clearTimeout(idleTimer);
    clearTimeout(tourWake);
    resetInput();
    cancelAnimationFrame(request);
    bindings.abort();
    resizeObserver.disconnect();
    peers.clear();
    if (mobile && renderer.getPixelRatio() !== normalRatio) renderer.setPixelRatio(normalRatio);
    if (state) disposeScene(state.scene);
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    talk(active) {
      traffic?.talk(active ? neighbour : -1, pose);
      schedule();
    },
    makeSpace(others) {
      if (driving || standingPose) return;
      for (let i = 0; i < 49; i++) {
        const offset = [0,1,-1,2,-2,3,-3][i % 7] * 1.3;
        const depth = [0,1,-1,2,-2,3,-3][Math.floor(i / 7)] * 1.3;
        const x = pose.x + offset * Math.cos(pose.yaw) - depth * Math.sin(pose.yaw);
        const z = pose.z + offset * Math.sin(pose.yaw) + depth * Math.cos(pose.yaw);
        if (!passable(state.bounds,state.blockers,x,z,.35)) continue;
        if (others.some(p=>Math.hypot(p.x-x,p.z-z)<.95)) continue;
        pose.x=x;
        pose.z=z;
        break;
      }
    },
    meet(player) {
      reset();
      follow = true;
      for (let i = 0; i < 12; i++) {
        const angle = player.yaw + Math.PI * i / 6;
        const x = player.x - 2.4 * Math.sin(angle);
        const z = player.z + 2.4 * Math.cos(angle);
        if (passable(state.bounds, state.blockers, x, z, .35)) {
          pose = {x,z,yaw:angle,pitch:-.12};
          break;
        }
      }
      schedule();
    },
    snapshot() {
      const yaw = moving && !driving ? direction : pose.yaw;
      return {x:pose.x,z:pose.z,lift:Math.round((pose.lift||0)*100)/100,yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),
        mode:driving ? 'drive' : standingPose ? 'sit' : action || 'walk'};
    },
    showPlayers(list) {
      if (mobile) {
        const ratio = list.length >= 8 ? 1 : list.length < 5 ? normalRatio : renderer.getPixelRatio();
        if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
      }
      peers.sync(state.scene,list);
      schedule();
    },
    dress(style) {
      appearance = style;
      state.scene.remove(avatar.group,avatar.shadow);
      disposeScene(avatar.group);
      disposeScene(avatar.shadow);
      avatar = makeVisitor(style);
      state.scene.add(avatar.group,avatar.shadow);
      schedule();
    },
    get front() { return front; },
    flipCamera() { front = !front; schedule(); },
    gesture, startTour, stopTour,
    pauseTour() { tour?.pause(); schedule(); },
    nextStop() { if (tour && !tour.next()) stopTour(); schedule(); },
    resumeFrame: schedule,
    load, focusTable, reset, resetInput, destroy, toggleSeat,
    visitGallery() {
      if (!state.galleryPanels) return;
      reset();
      const distance = Math.min(25, Math.max(10, 14.8 / (camera.aspect * Math.tan(camera.fov * Math.PI / 360))));
      pose = { x: 0, z: 29.6 - distance, yaw: Math.PI, pitch: Math.atan(1.45 / distance) };
      schedule();
    },
    setHallNight(enabled) {
      hallNight = enabled;
      if (!state.setNight) return;
      state.setNight(enabled);
      renderer.shadowMap.needsUpdate = true;
      schedule();
    },
    setView(mode) {
      stopTour();
      resetInput();
      if (mode === 'drive' && !driving) {
        driveLook = 0;
        const road = nearestRoad(paths, pose.x, pose.z);
        const start = passable(state.bounds, state.blockers, road.x, road.z, .91) ? road : nearestRoad(paths, state.start.x, state.start.z);
        const yaw = Math.cos(start.yaw - pose.yaw) < 0 ? start.yaw + Math.PI : start.yaw;
        pose = { ...start, yaw, pitch: -.045 };
      }
      overview = mode === 'overview';
      follow = mode === 'follow';
      front = false;
      driving = mode === 'drive';
      schedule();
    },
    track,
    setWeather(value) {
      weather=value;
      state.setWeather?.(value);
      renderer.shadowMap.needsUpdate=true;
      schedule();
    },
    setTraffic(enabled) {
      animateStreet = enabled;
      if (!enabled) traffic?.step(0);
      schedule();
    },
  };
}
