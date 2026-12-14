import { exhibits, groupLabel, groupLabelEn } from './exhibits.js?v=41';
import { local } from './language.js';
import { chapters } from './making.js';

export function routeFor(hall) {
  const points = [];
  const add = (x, z, yaw, pitch, title) => points.push({ x, z, yaw, pitch, title });
  const field = local('元朗實地考察', 'Yuen Long fieldwork');
  const land = local('土地用途', 'Land use');
  const process = local('製作流程', 'Design process');
  const right = Math.PI / 2;
  const assembly = !!hall.benches;
  if (assembly) {
    add(0, 16.45, 0, 0, local('學校禮堂', 'School hall'));
    add(0, -6, 0, .23, field);
    add(9, -6, 1.09, .19, land);
    add(0, -6, right, .1);
    add(0, 0, right, .08);
    add(8.3, 0, right, .18, process);
    add(0, 0, 0, 0);
  } else add(0, hall.start.z, 0, -.14, local('班別展館', 'Class gallery'));

  // Change rows via the centre aisle, never across a display table.
  const rows = new Map();
  hall.tables.forEach((table, index) => {
    if (!rows.has(table.z)) rows.set(table.z, []);
    rows.get(table.z).push({ table, index });
  });
  for (const [z, row] of rows) {
    const aisle = z + row[0].table.halfD + (assembly ? 1.9 : 2.1);
    add(0, aisle, 0, -.14);
    for (const { table, index } of row) {
      const e = exhibits[index];
      add(table.x, aisle, 0, -.22, local(groupLabel(e) + ' · ' + e.title, groupLabelEn(e) + ' · ' + e.titleEn));
    }
    add(0, aisle, 0, 0);
  }
  if (assembly) {
    add(0, 16, right, 0);
    add(9, 16, right, .15);
    add(9, 12.8, .98, .16, chapters[0]);
    for (let i = 1; i < chapters.length; i++) add(9, 9 + i * 5.45, right, .16, chapters[i]);
    add(9, 20, Math.PI, .1);
    for (const [i,x] of [9, 3.4, -3.4, -9].entries()) add(x, 21.3, Math.PI, .14,
      local('學生製作點滴 · ', 'Students at work · ') + chapters[i]);
  } else {
    const end = -hall.bounds.z + 6.4;
    add(0, end, 0, .14, field);
    add(-9, end, 0, .14, land);
    add(9, end, 0, .14, process);
    add(9, -8.7, right, .12, local('建築高度比較', 'Building heights'));
    add(9.6, -1.1, right, .12, local('街區布局比較', 'Compare layouts'));
  }
  return points;
}

export function guide(hall, pose, notify) {
  const route = routeFor(hall);
  const stops = route.filter(p => p.title);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index, from, duration, time, paused = false;
  const status = () => {
    const destination = route.slice(index).find(p => p.title);
    notify({ title: destination.title, number: stops.indexOf(destination) + 1, total: stops.length, paused });
  };
  function go(i, jump = false) {
    index = i;
    const dest = route[i];
    from = jump || reduced ? { ...dest } : { ...pose };
    const change = dest.yaw - from.yaw;
    from.turn = Math.atan2(Math.sin(change), Math.cos(change));
    duration = jump || reduced ? 0 : Math.max(.45, Math.abs(from.turn) / 1.6, Math.hypot(dest.x-from.x, dest.z-from.z) / 4.3);
    time = 0;
    if (!duration) Object.assign(pose, dest);
    status();
  }
  go(0, true);
  return {
    get resting() { return time >= duration; },
    get paused() { return paused; },
    pause() { paused = !paused; status(); },
    next() {
      const current = route.findIndex((point, i) => i >= index && point.title);
      const next = route.findIndex((point, i) => i > current && point.title);
      if (next < 0) return false;
      go(next, true);
      return true;
    },
    advance(dt) {
      if (paused) return true;
      time += dt;
      const dest = route[index];
      const t = duration ? Math.min(time / duration, 1) : 1;
      const ease = t * t * (3 - 2 * t);
      for (const key of ['x','z','pitch']) pose[key] = from[key] + (dest[key] - from[key]) * ease;
      pose.yaw = from.yaw + from.turn * ease;
      if (time >= duration + (dest.title ? 5 : 0)) {
        if (index === route.length - 1) return false;
        go(index + 1);
      }
      return true;
    },
  };
}
