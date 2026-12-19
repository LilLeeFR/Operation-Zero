export function animateCharacter(animation, elapsed, speed = 1, stride = 1) {
  if (!animation) return;
  const time = Number.isFinite(elapsed) ? elapsed : 0;
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const safeStride = Number.isFinite(stride) ? Math.max(0, Math.min(1.5, stride)) : 1;
  const targetGait = Math.max(0, Math.min(1.8, safeSpeed / 3.2)) * safeStride;
  const state = animation.motionState ||= { gait: 0, lastTime: time };
  const delta = Math.max(0, Math.min(0.1, time - state.lastTime));
  state.lastTime = time;
  const blend = 1 - Math.exp(-delta * 10);
  state.gait += (targetGait - state.gait) * blend;
  const gait = Math.max(0, Math.min(2.7, state.gait));
  const phase = time * (5.5 + gait * 3.5);
  const swing = Math.sin(phase) * 0.48 * gait;
  const idle = Math.max(0, 1 - Math.min(1, gait));
  const breathing = Math.sin(time * 1.65) * 0.012 * idle;
  animation.legs?.forEach((pivot, index) => {
    if (pivot?.rotation) pivot.rotation.x = index % 2 === 0 ? swing : -swing;
  });
  animation.arms?.forEach((pivot, index) => {
    if (pivot?.rotation) pivot.rotation.x = index % 2 === 0 ? -swing * 0.72 - breathing : swing * 0.72 - breathing;
  });
  if (animation.torso?.rotation) {
    animation.torso.rotation.z = Math.sin(phase * 0.5) * 0.025 * gait;
    animation.torso.rotation.x = breathing * 0.55;
  }
  if (animation.head?.rotation) animation.head.rotation.x = breathing * -0.8;
  return gait;
}
