import * as THREE from '../vendor/three.module.min.js';

const THIGH = .43;
const SHIN = .414;
const CYCLE = Math.PI * 2;

export function makeAvatar({ top = '#2c7b75', tone = '#bb896a', bag = '#bd784c' } = {}) {
  const group = new THREE.Group();
  group.name = '參觀者';
  group.visible = false;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const oval = new THREE.SphereGeometry(1, 16, 10);
  const capsule = new THREE.CapsuleGeometry(.5, 1, 5, 12);
  const material = color => new THREE.MeshStandardMaterial({ color, roughness: .78 });
  const jacket = material(top);
  const seam = material(new THREE.Color(top).multiplyScalar(.72));
  const trousers = material('#293947');
  const shoe = material('#e9e6d9');
  const sole = material('#c3c4bc');
  const skin = material(tone);
  const hair = material('#2b2930');
  const pack = material(bag);
  const packTrim = material(new THREE.Color(bag).multiplyScalar(.62));

  function piece(parent, geometry, mat, x, y, z, sx, sy, sz) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }

  function joint(parent, x, y, z = 0) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }

  const hips = joint(group, 0, .893);
  const torso = joint(hips, 0, .015);
  piece(hips, oval, trousers, 0, -.012, 0, .172, .112, .102);
  piece(torso, capsule, jacket, 0, .267, 0, .404, .28, .222);
  piece(torso, box, seam, 0, .265, -.106, .014, .36, .02);
  piece(torso, oval, seam, 0, .504, .029, .118, .089, .107);
  piece(torso, oval, skin, 0, .548, -.007, .056, .085, .058);
  const head = joint(torso, 0, .675, -.016);
  piece(head, oval, skin, 0, 0, -.016, .109, .137, .103);
  piece(head, oval, hair, 0, .053, .018, .110, .105, .100);
  piece(head, oval, skin, 0, -.014, -.112, .025, .028, .021);
  for (const side of [-1, 1]) {
    piece(head, oval, skin, side * .103, -.013, .004, .017, .034, .023);
    piece(head, oval, hair, side * .038, .011, -.102, .009, .009, .006);
  }

  piece(torso, capsule, pack, 0, .286, .152, .302, .201, .145);
  piece(torso, capsule, packTrim, 0, .210, .221, .228, .102, .048);
  piece(torso, box, packTrim, 0, .472, .155, .081, .026, .036);
  for (const x of [-.13, .13]) {
    const strap = piece(torso, box, packTrim, x, .351, -.102, .029, .252, .029);
    strap.rotation.z = x * .71;
  }

  const arms = [];
  const legs = [];
  for (const side of [-1, 1]) {
    const shoulder = joint(torso, side * .203, .438);
    piece(shoulder, capsule, jacket, 0, -.115, 0, .117, .160, .114);
    const elbow = joint(shoulder, 0, -.248);
    piece(elbow, capsule, jacket, 0, -.104, 0, .093, .139, .088);
    piece(elbow, capsule, skin, 0, -.237, -.012, .076, .061, .062);
    arms.push({ shoulder, elbow });

    const leg = joint(hips, side * .094, 0);
    piece(leg, capsule, trousers, 0, -THIGH / 2, 0, .144, .264, .147);
    const knee = joint(leg, 0, -THIGH);
    piece(knee, capsule, trousers, 0, -SHIN / 2, 0, .117, .246, .111);
    const ankle = joint(knee, 0, -SHIN);
    piece(ankle, oval, shoe, 0, -.021, -.062, .063, .056, .119);
    piece(ankle, oval, sole, 0, -.057, -.068, .066, .022, .125);
    legs.push({ leg, knee, ankle });
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({
    color: '#26362e', transparent: true, opacity: .19, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(.38, .25, 1);

  return {
    group, shadow,
    pose(x, z, yaw, floor, phase, moving, seated = false, look = 0) {
      group.position.set(x, floor, z);
      group.rotation.y = -yaw;
      shadow.position.set(x, floor + .019, z);
      if (seated) {
        // Seat top at 0.56 m. Rest the hips on it and keep both soles on the floor.
        hips.position.y = .67;
        torso.rotation.set(-.09, 0, 0);
        head.rotation.y = -look * .48;
        head.rotation.x = .18;
        for (const [i, { leg, knee, ankle }] of legs.entries()) {
          leg.rotation.x = 1.14;
          knee.rotation.x = -1.14;
          ankle.rotation.x = 0;
          arms[i].shoulder.rotation.set(.46, 0, i ? -.10 : .10);
          arms[i].elbow.rotation.x = .59;
        }
        return;
      }
      head.rotation.x = 0;
      hips.position.y = .893 + (moving ? Math.cos(phase * 2) * .021 : 0);
      torso.rotation.set(moving ? -.055 : 0, moving ? Math.sin(phase) * .086 : 0, moving ? Math.cos(phase) * .027 : 0);
      head.rotation.y = -torso.rotation.y * .62;

      for (let i = 0; i < legs.length; i += 1) {
        const { leg, knee, ankle } = legs[i];
        const { shoulder, elbow } = arms[i];
        const cycle = ((phase / CYCLE + i * .5) % 1 + 1) % 1;
        const stance = cycle < .57;
        const progress = stance ? cycle / .57 : (cycle - .57) / .43;
        const step = moving ? (stance ? progress * 2 - 1 : Math.cos(Math.PI * progress)) * .23 : 0;
        const lift = moving && !stance ? Math.sin(Math.PI * progress) * .125 : 0;
        const rise = hips.position.y - .079 - lift;
        const distance = Math.min(Math.hypot(step, rise), THIGH + SHIN - .004);
        const safeCos = THREE.MathUtils.clamp;
        const hipAim = Math.atan2(-step, rise);
        leg.rotation.x = hipAim + Math.acos(safeCos((THIGH ** 2 + distance ** 2 - SHIN ** 2) / (2 * THIGH * distance), -1, 1));
        knee.rotation.x = Math.acos(safeCos((THIGH ** 2 + SHIN ** 2 - distance ** 2) / (2 * THIGH * SHIN), -1, 1)) - Math.PI;
        ankle.rotation.x = -leg.rotation.x - knee.rotation.x + (lift ? Math.sin(progress * Math.PI) * .16 : 0);
        const swing = moving ? Math.cos(cycle * CYCLE) : 0;
        shoulder.rotation.x = -.32 * swing;
        shoulder.rotation.z = i ? .12 : -.12;
        elbow.rotation.x = .14 + (swing + 1) * .079;
      }
    },
  };
}
