import * as THREE from '../vendor/three.module.min.js';
import { makeVisitor, durations } from './visitor.js?v=38';
import { makeCar } from './traffic.js?v=45';
import { disposeScene } from './scenes.js?v=45';

function nameTag(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 100;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, 256, 70, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map:texture, depthWrite:false}));
  sprite.scale.set(1.65, .322, 1);
  return sprite;
}

export function createPeers() {
  const players = new Map();
  const matrix = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  const bounds = new THREE.Sphere();
  let animating = false;
  function remove(player) {
    player.tag.material.map.dispose();
    player.tag.material.dispose();
    player.root.removeFromParent();
    disposeScene(player.root);
    players.delete(player.target.id);
  }
  function sync(scene, list) {
    for (const player of players.values()) {
      if (!list.some(p => p.id === player.target.id)) remove(player);
    }
    for (const target of list) {
      let player = players.get(target.id);
      const style = [target.name,target.coat,target.skin,target.pack].join('|');
      if (player && style !== player.style) {
        remove(player);
        player = null;
      }
      if (!player) {
        const root = new THREE.Group();
        const avatar = makeVisitor(target, true);
        const tag = nameTag(target.name);
        root.add(avatar.group,avatar.shadow,tag);
        scene.add(root);
        player = {root,avatar,tag,style,x:target.x,z:target.z,yaw:target.yaw,phase:0};
        players.set(target.id,player);
      }
      if (player.target?.mode !== target.mode) {
        player.action = durations[target.mode] ? target.mode : '';
        player.started = performance.now();
      }
      player.target = target;
      if (target.mode === 'drive' && !player.car) {
        player.car = makeCar('#39759d');
        player.root.add(player.car);
      }
    }
  }
  function draw(now,dt,street,camera) {
    animating = false;
    if (!players.size) return;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for (const player of players.values()) {
      const {target,root,avatar,tag,car} = player;
      const age = Math.max(0,now-player.started)/1000;
      if (player.action && age>=durations[player.action]) player.action = '';
      if (player.action) animating = true;
      const distance = Math.hypot(target.x-player.x,target.z-player.z);
      const amount = distance > 8 ? 1 : 1-Math.exp(-dt*6);
      player.x += (target.x-player.x)*amount;
      player.z += (target.z-player.z)*amount;
      const delta = target.yaw-player.yaw;
      player.yaw += Math.atan2(Math.sin(delta),Math.cos(delta))*amount;
      const {x,z,yaw} = player;
      const driving = target.mode === 'drive';
      const seated = target.mode === 'sit';
      const elevation=target.lift||0;
      player.lift=(player.lift??elevation)*(1-amount)+elevation*amount;
      if(Math.abs(player.lift-elevation)>.01)animating=true;
      const floor = street ? .30 + player.lift : .014;
      root.visible = Math.hypot(camera.position.x-x,camera.position.z-z) > .6 || camera.position.y > 4;
      bounds.center.set(x,floor+1,z);
      bounds.radius = driving ? 3 : 1.7;
      root.visible = root.visible && frustum.intersectsSphere(bounds);
      if (distance > .015 || Math.abs(Math.sin(delta/2)) > .01) animating = true;
      if (!root.visible) continue;
      avatar.group.visible = avatar.shadow.visible = !driving;
      if (car) {
        car.visible = driving;
        car.position.set(x,.29,z);
        car.rotation.y = -yaw;
      }
      if (!driving) {
        player.phase += distance*amount*4.35;
        avatar.pose({x,z,yaw,floor,dt,phase:player.phase,walking:distance>.035,seated,action:player.action,age,time:now/1000});
      }
      tag.position.set(x,floor+(seated?1.97:2.3),z);
    }
  }
  return {sync,draw,clear() { for (const player of players.values()) remove(player); },
    get active() { return animating; }, get crowded() { return players.size >= 8; }};
}
