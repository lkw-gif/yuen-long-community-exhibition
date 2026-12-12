export const WALK_SPEED = { hall: 3.6, street: 7.2 };

export function nearbyBench(benches, pose) {
  return benches?.find(bench => {
    const dx = Math.max(0, Math.abs(pose.x - bench.x) - bench.halfW);
    const dz = Math.max(0, Math.abs(pose.z - bench.z) - bench.halfD);
    return Math.hypot(dx, dz) <= 1.45;
  });
}

export function passable(bounds, blockers, x, z, radius) {
  return Math.abs(x) <= bounds.x - radius && Math.abs(z - (bounds.centerZ ?? 0)) <= bounds.z - radius &&
    blockers.every(block => Math.abs(x - block.x) >= block.halfW + radius || Math.abs(z - block.z) >= block.halfD + radius);
}

export function move(pose, forward, strafe, distance, bounds, blockers, radius) {
  if (!forward && !strafe) return;
  const length = Math.max(1, Math.hypot(forward, strafe));
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const dx = (forward * sin + strafe * cos) * distance / length;
  const dz = (-forward * cos + strafe * sin) * distance / length;
  if (passable(bounds, blockers, pose.x + dx, pose.z, radius)) pose.x += dx;
  if (passable(bounds, blockers, pose.x, pose.z + dz, radius)) pose.z += dz;
}
