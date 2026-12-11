import * as THREE from '../vendor/three.module.min.js';
import { disposeScene, makeHall, makeStreet } from './scenes.js';
import { move, WALK_SPEED } from './navigation.js';

const EYE_HEIGHT = 1.65;
const directionFromKey = new Map([
  ['w', 'forward'], ['arrowup', 'forward'], ['s', 'back'], ['arrowdown', 'back'],
  ['a', 'left'], ['arrowleft', 'left'], ['d', 'right'], ['arrowright', 'right'],
  ['q', 'turn-left'], ['e', 'turn-right'],
]);

export function createViewer(viewport, events) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  viewport.prepend(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(62, 1, .045, 330);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const held = new Map();
  const bindings = new AbortController();
  let state;
  let pose;
  let inStreet = false;
  let overview = false;
  let azimuth = .13;
  let zoom = 1;
  let dragging;
  let last = 0;
  let request = 0;
  let lastNearby = -2;
  let suspended = false;

  const on = (target, type, handler, options) => target.addEventListener(type, handler, { ...options, signal: bindings.signal });

  function schedule() {
    if (!request && !suspended) request = requestAnimationFrame(frame);
  }

  function positionCamera() {
    if (state.ceiling) state.ceiling.visible = !overview;
    if (!overview) {
      camera.position.set(pose.x, EYE_HEIGHT, pose.z);
      camera.rotation.set(pose.pitch, -pose.yaw, 0, 'YXZ');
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

  function resetInput() {
    held.clear();
    dragging = undefined;
    viewport.dataset.dragging = 'false';
    last = 0;
  }

  function navigate(elapsed) {
    const actions = new Set(held.values());
    const strength = direction => actions.has(direction) ? 1 : 0;
    const turn = strength('turn-right') - strength('turn-left');
    if (overview) {
      azimuth += turn * elapsed * 1.27;
      return;
    }
    pose.yaw += turn * elapsed * 1.72;
    move(pose, strength('forward') - strength('back'), strength('right') - strength('left'),
      elapsed * WALK_SPEED[inStreet ? 'street' : 'hall'], state.bounds, state.blockers, .31);
  }

  function updateNearby() {
    let next = -1;
    let best = 5.3;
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
    const elapsed = last ? Math.min(.041, (now - last) / 1000) : 1 / 60;
    if (held.size) navigate(elapsed);
    positionCamera();
    renderer.render(state.scene, camera);
    events.heading(overview ? azimuth : pose.yaw);
    updateNearby();
    last = held.size ? now : 0;
    if (held.size) schedule();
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
    const scene = exhibit ? makeStreet(exhibit) : makeHall();
    if (state) disposeScene(state.scene);
    state = scene;
    inStreet = !!exhibit;
    reset();
  }

  function reset() {
    resetInput();
    pose = { ...state.start };
    overview = false;
    azimuth = .13;
    zoom = 1;
    schedule();
  }

  function focusTable(index) {
    const table = state.tables[index];
    if (!table) return;
    resetInput();
    overview = false;
    pose = { x: table.x, z: table.z + table.halfD + 1.15, yaw: 0, pitch: -.20 };
    schedule();
  }

  function selectTable(event) {
    const rect = viewport.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    ray.setFromCamera(pointer, camera);
    const candidates = state.tables.flatMap(table => [table.plaque, table.clickSurface]);
    const [hit] = ray.intersectObjects(candidates, false);
    if (hit) events.select(hit.object.userData.exhibit);
  }

  const resizeObserver = new ResizeObserver(resize);
  on(viewport, 'pointerdown', event => {
    if (event.target.closest('button') || event.button !== 0 || suspended || dragging) return;
    viewport.focus({ preventScroll: true });
    viewport.setPointerCapture(event.pointerId);
    dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
    viewport.dataset.dragging = 'true';
  });
  on(viewport, 'pointermove', event => {
    if (dragging?.id !== event.pointerId) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;
    dragging.travel += Math.abs(dx) + Math.abs(dy);
    dragging.x = event.clientX;
    dragging.y = event.clientY;
    if (dragging.travel < 5) return;
    if (overview) azimuth -= dx * .006;
    else {
      pose.yaw += dx * .0041;
      pose.pitch = THREE.MathUtils.clamp(pose.pitch - dy * .004, -1.2, 1.2);
    }
    schedule();
  });
  on(viewport, 'pointerup', event => {
    if (dragging?.id !== event.pointerId) return;
    if (dragging.travel < 7 && state.tables.length) selectTable(event);
    dragging = undefined;
    viewport.dataset.dragging = 'false';
  });
  on(viewport, 'lostpointercapture', event => {
    if (event.pointerId === dragging?.id) resetInput();
  });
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
      if (overview && !direction.startsWith('turn-')) return;
      event.preventDefault();
      held.set(key, direction);
      schedule();
    } else if (key === 'enter' && lastNearby >= 0 && event.target === viewport) {
      event.preventDefault();
      events.select(lastNearby);
    }
  });
  on(window, 'keyup', event => held.delete(event.key.toLowerCase()));
  on(window, 'blur', resetInput);
  on(document, 'visibilitychange', () => { if (document.hidden) resetInput(); });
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
    renderer.render(state.scene, camera);
  } catch (error) {
    destroy();
    throw error;
  }

  function destroy() {
    cancelAnimationFrame(request);
    bindings.abort();
    resizeObserver.disconnect();
    if (state) disposeScene(state.scene);
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    load, focusTable, reset, resetInput, destroy,
    setOverview(enabled) {
      resetInput();
      overview = enabled;
      schedule();
    },
    drive(token, direction) {
      if (overview || suspended) return;
      if (direction) held.set(token, direction);
      else held.delete(token);
      schedule();
    },
    nudge(direction) {
      if (overview || suspended) return;
      const forward = direction === 'forward' ? 1 : direction === 'back' ? -1 : 0;
      const strafe = direction === 'right' ? 1 : direction === 'left' ? -1 : 0;
      move(pose, forward, strafe, .32, state.bounds, state.blockers, .31);
      schedule();
    },
  };
}
