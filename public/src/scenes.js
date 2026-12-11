import * as THREE from '../vendor/three.module.min.js';
import { SIZE, exhibits, groupLabel, world } from './exhibits.js';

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
  return new THREE.MeshStandardMaterial({ map: texture, roughness: glassy ? 0.43 : 0.76 });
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
  if (style === 'twin') {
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
    if (!['arcade', 'court'].includes(style)) {
      const paired = style === 'twin';
      const front = d * (paired ? .485 : .442);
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

function bridge(group, mat, [x, z, angle, span]) {
  const structure = new THREE.Group();
  const [px, pz] = world(x, z);
  structure.position.set(px, 0, pz);
  structure.rotation.y = angle;
  group.add(structure);
  const white = mat('#efece3');
  box(structure, white, 0, 3.95, 0, span, .33, 1.65);
  for (const end of [-1, 1]) {
    box(structure, white, end * (span / 2 - .35), 1.98, 0, .38, 3.96, .44);
    box(structure, white, 0, 4.5, end * .76, span, .15, .08);
    for (let step = 0; step <= 6; step += 1) {
      box(structure, white, (step / 6 - .5) * (span - .2), 4.24, end * .76, .08, .63, .08);
    }
  }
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
    ctx.fillText('行人過路處', 26, 64);
    ctx.font = '24px sans-serif';
    ctx.fillText('Pedestrian crossing', 26, 107);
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
  for (const area of exhibit.parks) {
    polygon(group, mat(detail ? '#77925e' : '#609343'), area.map(p => world(...p)), .148);
    if (detail) {
      const [x, z] = area.reduce((res, p) => [res[0] + p[0] / area.length, res[1] + p[1] / area.length], [0, 0]);
      for (let i = 0; i < 3; i += 1) {
        const point = world(x + (i - 1) * 2.3, z + (i % 2) * 2.3);
        tree(group, mat, ...point, .65 + i * .12, i);
      }
      bench(group, mat, ...world(x - 1.3, z + 2.8));
    }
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
  for (const [x, z, direction] of exhibit.crossings) {
    const [cx, cz] = world(x, z);
    for (let i = -2; i <= 2; i += 1) {
      const crossing = box(group, paint, cx + (direction === 'x' ? i * .74 : 0), .37, cz + (direction === 'z' ? i * .74 : 0), .43, .018, 4.7);
      crossing.rotation.y = direction === 'x' ? 0 : Math.PI / 2;
    }
    if (detail) {
      const label = mat('#b48b3e');
      for (const side of [-1, 1]) {
        for (let row = -1; row <= 1; row += 1) {
          const mx = cx + (direction === 'x' ? 0 : side * 2.95 + row * .19);
          const mz = cz + (direction === 'z' ? 0 : side * 2.95 + row * .19);
          box(group, label, mx, .379, mz, direction === 'x' ? 1.8 : .095, .012, direction === 'x' ? .095 : 1.8);
        }
      }
      if (x === exhibit.crossings[0][0] && z === exhibit.crossings[0][1]) {
        crossingSign(group, mat, cx + (direction === 'z' ? 3.35 : 2.15), cz + (direction === 'x' ? -3.55 : -.8), direction === 'x' ? 0 : Math.PI / 2);
      }
    }
  }
  const blockers = exhibit.buildings.map(b => building(group, mat, b, detail));
  for (const spec of exhibit.bridges ?? []) bridge(group, mat, spec);
  if (exhibit.heroTree) tree(group, mat, ...world(...exhibit.heroTree), 2.03, 1);
  batchRepeatedMeshes(group);
  return { group, blockers };
}

function sign(group, x, y, z, width, height, theme, label, subtitle, variant = 'wall') {
  const texture = canvasTexture(768, 256, ctx => {
    ctx.fillStyle = theme;
    ctx.fillRect(0, 0, 768, 256);
    ctx.fillStyle = '#e7c596';
    ctx.fillRect(33, 32, 62, 6);
    ctx.fillStyle = '#fff9ed';
    ctx.font = `bold ${variant === 'wall' ? 62 : 69}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
    ctx.fillText(label, 33, 123, 690);
    ctx.fillStyle = '#e3dfc9';
    ctx.font = '34px "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.fillText(subtitle, 36, 190, 690);
  });
  return mesh(group, PLANE, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), x, y, z, width, height, 1);
}

function wood() {
  const texture = canvasTexture(512, 256, ctx => {
    ctx.fillStyle = '#ba8557';
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 190; i += 1) {
      const y = (i * 37.19) % 256;
      ctx.strokeStyle = i % 4 === 0 ? '#75472535' : '#ffe4ad35';
      ctx.lineWidth = i % 7 === 0 ? 1.7 : .58;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(150, y - 4 * Math.sin(i), 365, y + 5 * Math.cos(i), 512, y);
      ctx.stroke();
    }
  });
  return new THREE.MeshStandardMaterial({ map: texture, roughness: .72 });
}

export function makeHall() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d7dfdb');
  const mat = palette();
  light(scene, false);
  const cream = mat('#e4ddcd');
  const warm = mat('#d6d1c0');
  const green = mat('#23413c');
  const tabletop = wood();
  const rows = Math.ceil(exhibits.length / 2);
  const roomW = 28;
  const roomD = 12 + rows * 9;
  const wallZ = -roomD / 2;
  box(scene, warm, 0, -.15, 0, roomW, .3, roomD);
  for (let row = 0; row < Math.ceil(roomD / 2); row += 1) {
    for (let col = 0; col < Math.ceil(roomW / 3); col += 1) {
      const tileWidth = roomW / Math.ceil(roomW / 3);
      const tileDepth = roomD / Math.ceil(roomD / 2);
      const value = ['#dcd5c5', '#d1cabe', '#d8d0c1', '#d6cfbf'][(col * 3 + row) % 4];
      box(scene, mat(value), (col + .5) * tileWidth - roomW / 2, -.025, (row + .5) * tileDepth - roomD / 2, tileWidth - .024, .052, tileDepth - .022);
    }
  }
  box(scene, cream, 0, 2.65, wallZ, roomW, 5.3, .3);
  box(scene, cream, roomW / 2, 2.65, 0, .3, 5.3, roomD);
  box(scene, cream, 0, 2.65, -wallZ, roomW, 5.3, .3);
  box(scene, cream, -roomW / 2, .55, 0, .28, 1.1, roomD);
  box(scene, cream, -roomW / 2, 4.91, 0, .28, .78, roomD);
  const windowMaterial = new THREE.MeshBasicMaterial({ color: '#d9e9e9' });
  box(scene, windowMaterial, -roomW / 2 - .16, 2.82, 0, .08, 3.5, roomD);
  for (let z = wallZ + 1.5; z < -wallZ; z += 3.5) {
    box(scene, green, -roomW / 2, 2.82, z, .15, 3.5, .095);
    box(scene, mat('#c3c4b0'), -roomW / 2 + .82, .008, z, 1.65, .008, .045);
  }
  box(scene, green, -roomW / 2, 2.2, 0, .12, .06, roomD);
  box(scene, green, 0, .23, wallZ + .15, roomW, .46, .08);
  const ceiling = new THREE.Group();
  box(ceiling, new THREE.MeshBasicMaterial({ color: '#d9d1bd' }), 0, 5.33, 0, roomW, .24, roomD);
  for (let z = wallZ + 3; z < -wallZ; z += 5) {
    box(ceiling, new THREE.MeshBasicMaterial({ color: '#e0d8c3' }), 0, 5.13, z, roomW, .26, .36);
    box(ceiling, new THREE.MeshBasicMaterial({ color: '#fff4d7' }), 0, 4.98, z, roomW * .58, .05, .12);
  }
  box(scene, green, 0, 2.86, wallZ + .29, 11.8, 3.77, .11);
  sign(scene, 0, 2.86, wallZ + .35, 10.5, 3.5, '#25423d', '元朗社區設計', '2D 班　・　虛擬展覽');
  for (const x of [-11, 11]) {
    const planterZ = wallZ + 1.3;
    mesh(scene, CYLINDER, mat('#a97b5c'), x, .38, planterZ, .77, .76, .77);
    tree(scene, mat, x, planterZ, .63, x > 0 ? 1 : 0);
  }
  const tables = exhibits.map((exhibit, index) => {
    const x = (index % 2 ? 1 : -1) * 5.16;
    const z = (rows - 1) * 4.5 - .5 - Math.floor(index / 2) * 9;
    const w = 5.92;
    const d = 3.65;
    box(scene, mat('#b1a38c'), x, .006, z, w + .57, .009, d + .57);
    box(scene, mat('#624a38'), x, .85, z, w - .28, .19, d - .27);
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) box(scene, mat('#544334'), x + dx * (w / 2 - .34), .43, z + dz * (d / 2 - .3), .22, .86, .22);
    }
    box(scene, tabletop, x, 1, z, w, .17, d);
    box(scene, mat('#eee5d2'), x, 1.11, z - .10, 5.04, .08, 2.84);
    const { group } = makeDistrict(exhibit, false, mat);
    group.scale.setScalar(.036);
    group.position.set(x, 1.162, z - .10);
    scene.add(group);
    const plaque = sign(scene, x, 1.091, z + d / 2 - .28, 1.45, .40, '#24443d', groupLabel(exhibit), exhibit.title, 'plaque');
    plaque.rotation.x = -Math.PI / 2;
    plaque.userData.exhibit = index;
    const clickSurface = box(scene, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), x, 1.53, z, w, 1.2, d + .25);
    clickSurface.userData.exhibit = index;
    return { x, z, halfW: w / 2, halfD: d / 2, plaque, clickSurface, index };
  });
  batchRepeatedMeshes(scene);
  scene.add(ceiling);
  return {
    scene, tables, ceiling, blockers: tables, bounds: { x: roomW / 2 - .32, z: roomD / 2 - .32 },
    start: { x: 0, z: roomD / 2 - 2.4, yaw: 0, pitch: -.12 },
    frame: { x: 0, z: 0, width: roomW, depth: roomD },
  };
}

export function makeStreet(exhibit) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d6e7e7');
  scene.fog = new THREE.Fog('#d6e7e7', 88, 234);
  const mat = palette();
  light(scene, true);
  const { group, blockers } = makeDistrict(exhibit, true, mat);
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
  const [x, z] = world(...exhibit.start);
  return {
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
    if (!object.isMesh) return;
    if (object.isInstancedMesh) object.dispose();
    if (!shared.has(object.geometry)) geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      if (material.map) textures.add(material.map);
    }
  });
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}
