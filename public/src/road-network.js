import { world } from './exhibits.js?v=41';

export function roadPaths(exhibit) {
  return exhibit.roads.map(([width, vertices]) => {
    const points = vertices.map(point => world(...point));
    let length = 0;
    const segments = points.slice(1).map(([x1, z1], i) => {
      const [x, z] = points[i];
      const span = Math.hypot(x1 - x, z1 - z);
      const dx = (x1 - x) / span;
      const dz = (z1 - z) / span;
      const segment = { x, z, dx, dz, span, at: length, width };
      length += span;
      return segment;
    });
    return { segments, length, width };
  });
}

export function nearestRoad(paths, x, z) {
  let nearest;
  for (const path of paths) {
    for (const edge of path.segments) {
      const along = Math.max(0, Math.min(edge.span, (x - edge.x) * edge.dx + (z - edge.z) * edge.dz));
      const px = edge.x + along * edge.dx;
      const pz = edge.z + along * edge.dz;
      const distance = Math.hypot(x - px, z - pz);
      if (!nearest || distance < nearest.distance) {
        nearest = { x: px, z: pz, distance, yaw: Math.atan2(edge.dx, -edge.dz), width: edge.width };
      }
    }
  }
  return nearest;
}

export function alongRoad(path, travelled, lateral) {
  const period = 2 * path.length;
  const cycle = ((travelled % period) + period) % period;
  const forward = cycle < path.length;
  const distance = forward ? cycle : period - cycle;
  const edge = path.segments.find(segment => distance <= segment.at + segment.span) ?? path.segments.at(-1);
  const along = distance - edge.at;
  const ramp = Math.min(1, distance / 3, (path.length - distance) / 3);
  const offset = lateral * ramp * (forward ? 1 : -1);
  const dx = forward ? edge.dx : -edge.dx;
  const dz = forward ? edge.dz : -edge.dz;
  return { x: edge.x + along * edge.dx + offset * edge.dz, z: edge.z + along * edge.dz - offset * edge.dx, yaw: Math.atan2(dx, -dz) };
}
