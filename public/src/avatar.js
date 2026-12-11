import * as THREE from '../vendor/three.module.min.js';

export function makeAvatar({ top = '#2c7b75', tone = '#bb896a', bag = '#bd784c' } = {}) {
  const group = new THREE.Group();
  group.name = '參觀者';
  group.visible = false;
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const rounded = new THREE.SphereGeometry(1, 16, 10);
  const material = colour => new THREE.MeshStandardMaterial({ color: colour, roughness: .76 });
  const jacket = material(top);
  const cuff = material('#285657');
  const trousers = material('#293947');
  const shoes = material('#eee9dc');
  const skin = material(tone);
  const hair = material('#29282a');
  const backpack = material(bag);

  function piece(parent, geo, mat, x, y, z, sx, sy, sz) {
    const model = new THREE.Mesh(geo, mat);
    model.position.set(x, y, z);
    model.scale.set(sx, sy, sz);
    parent.add(model);
    return model;
  }

  piece(group, rounded, jacket, 0, 1.27, 0, .245, .34, .15);
  piece(group, rounded, cuff, 0, 1.05, 0, .212, .11, .131);
  piece(group, rounded, skin, 0, 1.73, -.008, .124, .155, .116);
  piece(group, rounded, hair, 0, 1.791, .022, .127, .113, .12);
  piece(group, rounded, cuff, 0, 1.517, .05, .14, .085, .107);
  piece(group, rounded, backpack, 0, 1.27, .178, .171, .235, .103);
  piece(group, rounded, backpack, 0, 1.184, .242, .13, .121, .071);
  for (const x of [-.12, .12]) piece(group, cube, cuff, x, 1.36, -.127, .032, .34, .027);

  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .237, 1.485, 0);
    group.add(arm);
    piece(arm, rounded, jacket, side * .027, -.192, 0, .07, .23, .074);
    piece(arm, rounded, skin, side * .039, -.415, -.015, .057, .078, .052);
    arms.push(arm);

    const leg = new THREE.Group();
    leg.position.set(side * .115, 1.03, 0);
    group.add(leg);
    piece(leg, rounded, trousers, 0, -.443, 0, .097, .48, .095);
    piece(leg, rounded, shoes, 0, -.965, -.047, .092, .063, .153);
    legs.push(leg);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: '#26362e', transparent: true, opacity: .19, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(.45, .31, 1);

  return {
    group, shadow,
    pose(x, z, yaw, floor, phase, moving) {
      const swing = moving ? Math.sin(phase) * .43 : 0;
      group.position.set(x, floor + (moving ? Math.abs(Math.sin(phase)) * .034 : 0), z);
      group.rotation.y = -yaw;
      shadow.position.set(x, floor + .019, z);
      for (let i = 0; i < 2; i += 1) {
        legs[i].rotation.x = (i ? -1 : 1) * swing;
        arms[i].rotation.x = (i ? 1 : -1) * swing * .8;
        arms[i].rotation.z = i ? .10 : -.10;
      }
    },
  };
}
