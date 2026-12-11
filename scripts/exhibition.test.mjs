import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { exhibits, SIZE, photo, world } from '../public/src/exhibits.js';
import { move, passable } from '../public/src/navigation.js';

const bounds = { x: SIZE.width / 2 - .4, z: SIZE.depth / 2 - .4 };
const toBlock = ([, x, z, width, depth]) => {
  const [px, pz] = world(x, z);
  return { x: px, z: pz, halfW: width * SIZE.width / 200, halfD: depth * SIZE.depth / 200 };
};

test('four confirmed student exhibits have unique places and usable entrances', () => {
  const groups = exhibits.filter(item => item.className === '2D');
  assert.deepEqual(groups.map(item => item.group), [1, 2, 3, 4]);
  assert.equal(new Set(exhibits.map(item => item.id)).size, exhibits.length);
  for (const exhibit of exhibits) {
    const [x, z] = world(...exhibit.start);
    assert.ok(passable(bounds, exhibit.buildings.map(toBlock), x, z, .31), exhibit.id);
    for (const building of exhibit.buildings) {
      const block = toBlock(building);
      assert.ok(Math.abs(block.x) + block.halfW < bounds.x, building[0]);
      assert.ok(Math.abs(block.z) + block.halfD < bounds.z, building[0]);
    }
  }
  assert.ok(groups[0].buildings.some(item => item.at(-1) === 'spire'));
  assert.ok(groups[1].buildings.some(item => item.at(-1) === 'arcade'));
  assert.equal(groups[2].bridges.length, 2);
  assert.ok(groups[2].heroTree);
  assert.equal(groups[3].buildings.length, 6);
});

test('walking is frame-rate independent, diagonal movement is normalized and obstacles stop the viewer', () => {
  const limits = { x: 4, z: 4 };
  const obstacles = [{ x: 0, z: 0, halfW: 1, halfD: 1 }];
  const pose = { x: 0, z: 2, yaw: 0 };
  for (let i = 0; i < 40; i += 1) move(pose, 1, 0, .08, limits, obstacles, .31);
  assert.ok(pose.z >= 1.31 && pose.z < 1.4);
  for (let i = 0; i < 100; i += 1) move(pose, 0, 1, .08, limits, obstacles, .31);
  assert.ok(pose.x <= 3.69 && pose.x > 3.59);
  const diagonal = { x: 0, z: 0, yaw: Math.PI / 5 };
  move(diagonal, 1, 1, .1, limits, [], .31);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - .1) < 1e-10);
});

test('all public image variants are local WebP files without EXIF or XMP chunks', async () => {
  for (const item of exhibits) {
    for (const view of ['model', 'plan', 'thumb']) {
      const image = await readFile(new URL(`../public/${photo(item, view)}`, import.meta.url));
      assert.equal(image.toString('ascii', 0, 4), 'RIFF');
      assert.equal(image.toString('ascii', 8, 12), 'WEBP');
      for (let offset = 12; offset < image.length;) {
        const chunk = image.toString('ascii', offset, offset + 4);
        assert.ok(!['EXIF', 'XMP '].includes(chunk), `${item.id} ${view}`);
        const length = image.readUInt32LE(offset + 4);
        offset += length + (length % 2) + 8;
      }
    }
  }
});
