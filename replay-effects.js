const DEBRIS_COUNTS = Object.freeze({ crate: 9, glass: 14, light: 7, barrier: 12 });

export function getReplayDebrisParticles(events, timeMs, resolvePosition = null) {
  if (!Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0) return [];
  const particles = [];
  for (const event of events) {
    if (event?.type !== 'environment-destroyed' || !Number.isFinite(event.timeMs) ||
        event.timeMs < 0 || event.timeMs > timeMs || typeof event.data?.id !== 'string') continue;
    const age = (timeMs - event.timeMs) / 1000;
    const type = typeof event.data.type === 'string' ? event.data.type : 'crate';
    const count = DEBRIS_COUNTS[type] || 8;
    const saved = event.data.position;
    const fallback = typeof resolvePosition === 'function' ? resolvePosition(event.data.id) : null;
    const origin = saved && [saved.x, saved.y, saved.z].every(Number.isFinite) ? saved : fallback;
    if (!origin || ![origin.x, origin.y, origin.z].every(Number.isFinite)) continue;
    for (let index = 0; index < count; index++) {
      const lifetime = 1.8 + (index % 4) * .2;
      if (age < 0 || age >= lifetime - 1e-9) continue;
      const size = .09 + (index % 4) * .035;
      const vx = Math.sin(index * 7.1) * (1.2 + index % 3);
      const vy = 1.5 + (index % 5) * .35;
      const vz = Math.cos(index * 4.7) * (1.1 + index % 4);
      particles.push({
        id: event.data.id + ':' + index, type, size, life: lifetime - age,
        x: origin.x + vx * age,
        y: origin.y + vy * age - 3.75 * age * age,
        z: origin.z + vz * age,
        rotationX: age * 3, rotationY: 0, rotationZ: age * 2.4,
      });
    }
  }
  return particles.slice(-40);
}
