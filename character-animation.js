export function animateCharacter(animation, elapsed, speed = 1, stride = 1, pose = 'auto') {
  if (!animation) return;
  const time = Number.isFinite(elapsed) ? elapsed : 0;
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const safeStride = Number.isFinite(stride) ? Math.max(0, Math.min(1.5, stride)) : 1;
  const targetGait = Math.max(0, Math.min(1.8, safeSpeed / 3.2)) * safeStride;
  const safePose = ['idle', 'moving', 'alert', 'engage', 'stunned'].includes(pose) ? pose : 'auto';
  const state = animation.motionState ||= { gait: 0, lastTime: time, lean: 0, armRaise: 0, headTilt: 0, pose: 'idle' };
  const delta = Math.max(0, Math.min(0.1, time - state.lastTime));
  state.lastTime = time;
  const blend = 1 - Math.exp(-delta * 10);
  state.gait += (targetGait - state.gait) * blend;
  const gait = Math.max(0, Math.min(2.7, state.gait));
  const phase = time * (5.5 + gait * 3.5);
  const swing = Math.sin(phase) * 0.48 * gait;
  const idle = Math.max(0, 1 - Math.min(1, gait));
  const breathing = Math.sin(time * 1.65) * 0.012 * idle;
  const targetLean = safePose === 'engage' ? 0.055 : safePose === 'alert' ? 0.028 : safePose === 'stunned' ? -0.045 : safePose === 'moving' ? Math.min(0.035, targetGait * 0.02) : 0;
  const targetArmRaise = safePose === 'engage' ? 0.13 : safePose === 'alert' ? 0.055 : safePose === 'stunned' ? -0.09 : 0;
  const targetHeadTilt = safePose === 'alert' ? 0.035 : safePose === 'stunned' ? 0.095 : 0;
  state.lean += (targetLean - state.lean) * blend;
  state.armRaise += (targetArmRaise - state.armRaise) * blend;
  state.headTilt += (targetHeadTilt - state.headTilt) * blend;
  state.pose = safePose;
  animation.legs?.forEach((pivot, index) => {
    if (pivot?.rotation) pivot.rotation.x = index % 2 === 0 ? swing : -swing;
  });
  animation.arms?.forEach((pivot, index) => {
    if (pivot?.rotation) {
      pivot.rotation.x = (index % 2 === 0 ? -swing * 0.72 : swing * 0.72) - breathing + state.armRaise;
      pivot.rotation.z = (index % 2 === 0 ? -1 : 1) * state.armRaise * 0.32;
    }
  });
  animation.forearms?.forEach((pivot, index) => {
    if (!pivot?.rotation) return;
    pivot.rotation.x = (index % 2 === 0 ? swing : -swing) * 0.12 - state.armRaise * 0.16 - breathing;
    pivot.rotation.z = (index % 2 === 0 ? -1 : 1) * (0.025 + state.armRaise * 0.08);
  });
  animation.hands?.forEach((pivot, index) => {
    if (!pivot?.rotation) return;
    pivot.rotation.x = -state.armRaise * 0.1 + Math.sin(phase + index * 0.7) * 0.018 * gait;
    pivot.rotation.z = (index % 2 === 0 ? 1 : -1) * (0.018 + state.armRaise * 0.06);
  });
  if (animation.torso?.rotation) {
    animation.torso.rotation.z = Math.sin(phase * 0.5) * 0.025 * gait;
    animation.torso.rotation.x = breathing * 0.55 - state.lean;
  }
  if (animation.head?.rotation) animation.head.rotation.x = breathing * -0.8 + state.headTilt;
  return gait;
}
