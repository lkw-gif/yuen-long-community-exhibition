import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { exhibits, landUses, SIZE, photo, world } from '../public/src/exhibits.js';
import { nearbyBench, move, passable } from '../public/src/navigation.js';
import { alongRoad, nearestRoad, roadPaths } from '../public/src/road-network.js';

const bounds = { x: SIZE.width / 2 - .4, z: SIZE.depth / 2 - .4 };
const toBlock = ([, x, z, width, depth]) => {
  const [px, pz] = world(x, z);
  return { x: px, z: pz, halfW: width * SIZE.width / 200, halfD: depth * SIZE.depth / 200 };
};

test('all confirmed student exhibits have unique places and usable entrances', () => {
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
  const slow = { x: 0, z: 0, yaw: 0 };
  move(slow, .25, 0, .1, limits, [], .31);
  assert.equal(slow.z, -.025);
});

test('all public image variants are local WebP files without EXIF or XMP chunks', async () => {
  for (const item of exhibits) {
    const files = (item.noPlan ? ['thumb'] : ['plan', 'thumb']).map(view => photo(item, view));
    for (let i = 1; i <= item.photoCount; i += 1) files.push(photo(item, 'model', i));
    for (const file of files) {
      const image = await readFile(new URL(`../public/${file}`, import.meta.url));
      assert.equal(image.toString('ascii', 0, 4), 'RIFF');
      assert.equal(image.toString('ascii', 8, 12), 'WEBP');
      for (let offset = 12; offset < image.length;) {
        const chunk = image.toString('ascii', offset, offset + 4);
        assert.ok(!['EXIF', 'XMP '].includes(chunk), file);
        const length = image.readUInt32LE(offset + 4);
        offset += length + (length % 2) + 8;
      }
    }
  }
});

test('each street uses the exhibit roads and supplies a legal driving entry', () => {
  for (const item of exhibits) {
    const paths = roadPaths(item);
    const origin = nearestRoad(paths, ...world(...item.start));
    assert.ok(origin.distance < 10, item.id);
    assert.ok(passable(bounds, item.buildings.map(toBlock), origin.x, origin.z, .91), item.id);
    for (const path of paths) {
      for (let distance = 0; distance <= path.length * 2; distance += 2.5) {
        const route = alongRoad(path, distance, path.width * .22);
        assert.ok(nearestRoad(paths, route.x, route.z).distance <= path.width * .22 + .01, item.id);
        assert.ok(Number.isFinite(route.yaw));
      }
    }
  }
});

test('the course land-use key has eight distinct categories and marks only sourced plot uses', () => {
  assert.deepEqual(landUses.map(use => use.id), ['residential', 'commercial', 'school', 'mall', 'other', 'green', 'square', 'footpath']);
  assert.equal(new Set(landUses.map(use => use.colour)).size, landUses.length);
  for (const item of exhibits) {
    assert.equal(item.plotUses.length, item.plots.length, item.id);
    for (const use of item.plotUses) assert.ok(use === null || landUses.some(entry => entry.id === use), item.id);
    assert.ok(item.titleEn && item.summaryEn && item.altEn, item.id);
  }
});

test('bench prompts are accessible at either end and do not block the centre aisle', () => {
  const seats = [-5.3, 5.3].map(x => ({ x, z: 23.6, halfW: 2.2, halfD: .38 }));
  for (const bench of seats) {
    for (const sign of [-1, 1]) {
      assert.equal(nearbyBench(seats, { x: bench.x + 3 * sign, z: bench.z }), bench);
      assert.equal(nearbyBench(seats, { x: bench.x, z: bench.z + sign }), bench);
    }
  }
  assert.equal(nearbyBench(seats, { x: 0, z: 23.6 }), undefined);
  assert.equal(nearbyBench(undefined, { x: 5.3, z: 23.6 }), undefined);
});

import {walkways,bridgeRoute,stepBridge,phase,stopForLight,run,landing} from '../public/src/walkways.js';
test('walk both ways over every bridge and stay at ground level underneath',()=>{
  for(const e of exhibits){
    const blocks=e.buildings.map(toBlock);
    for(const b of walkways(e)){
      const pose=bridgeRoute(b,0);
      for(let d=.1;d<2*(b.span+2*(run+landing+1));d+=.1){
        const p=bridgeRoute(b,d), {x,z}=pose;
        assert.ok(passable(bounds,blocks,p.x,p.z,.31),e.id+' '+d);
        pose.x=p.x; pose.z=p.z;
        stepBridge(pose,[b],x,z);
        assert.ok(Math.abs(pose.lift-p.lift)<.001,e.id+' '+d);
      }
      const ground={x:b.cx,z:b.cz,lift:0};
      stepBridge(ground,[b],b.cx,b.cz);
      assert.equal(ground.lift,0);
    }
  }
});
test('signal cycle separates pedestrians from moving traffic',()=>{
  for(let t=0;t<22;t+=.1) if(phase(t).walk) assert.ok(phase(t).red);
  for(const stop of [true,false]) assert.equal(stopForLight([{x:0,z:-5,dx:0,dz:-1,stop}],{x:1,z:0,yaw:0}),stop);
});

import {huntSpots} from '../public/src/hunt-spots.js';
test('all 16 neighbourhoods have reachable, separate treasure and teacher locations',()=>{
  assert.equal(exhibits.length,16);
  for(const e of exhibits){
    const blockers=e.buildings.map(toBlock);
    const spots=huntSpots(e,{bounds,blockers,bridges:walkways(e)});
    const [sx,sz]=world(...e.start);
    const queue=[[Math.round(sx),Math.round(sz)]], seen=new Set();
    for(const [x,z] of queue){
      if(seen.has(x+','+z)||!passable(bounds,blockers,x,z,.4))continue;
      seen.add(x+','+z);
      queue.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
    }
    for(const p of spots)assert.ok(p&&seen.has(p.x+','+p.z),e.id);
    assert.ok(Math.hypot(spots[0].x-spots[1].x,spots[0].z-spots[1].z)>=24);
  }
});
