export const TRAINING_LESSONS = Object.freeze([
  { id: 'movement', name: 'MOVEMENT COURSE', station: { x: -12, z: -10 }, instruction: 'Move to the cyan beacon at the end of the marked course. Cover at least 7.5 metres.', type: 'distance', target: 2.2, targetPosition: { x: -4, z: -10 } },
  { id: 'camera', name: 'CAMERA & LOOK', station: { x: 0, z: -22 }, instruction: 'Rotate your view through at least 120 degrees to learn camera control.', type: 'turn', target: 2.1 },
  { id: 'controller', name: 'CONTROLLER CONTROLS', station: { x: 12, z: -10 }, instruction: 'Demonstrate jump and crouch. Xbox: A jumps, B crouches. Keyboard: Space and C.', type: 'controller', target: 2 },
  { id: 'interface', name: 'INTERFACE & HUD', station: { x: -12, z: 18 }, instruction: 'Open the pause interface with ESC / Menu, review the controls, then resume.', type: 'interface', target: 2 },
  { id: 'objective', name: 'OBJECTIVE CONTROL', station: { x: 12, z: 18 }, instruction: 'Enter the marked objective zone and hold it for five seconds.', type: 'hold', target: 5 },
]);

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const angleDelta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class TrainingFacilitySystem {
  constructor(save) {
    this.save = save && typeof save === 'object' ? save : { profile: {} };
    this.profile = this.save.profile || (this.save.profile = {});
    this.profile.trainingLessons = this.profile.trainingLessons && typeof this.profile.trainingLessons === 'object' ? this.profile.trainingLessons : {};
    this.completed = new Set(TRAINING_LESSONS.filter(lesson => this.profile.trainingLessons[lesson.id]).map(lesson => lesson.id));
    this.profile.trainingCompleted = this.completed.size === TRAINING_LESSONS.length;
    this.activeLesson = null;
    this.progress = 0;
    this.startPosition = null;
    this.lastYaw = 0;
    this.turnRadians = 0;
    this.holdSeconds = 0;
    this.actions = new Set();
  }

  nearestStation(position, radius = 4.5) {
    let nearest = null;
    for (const lesson of TRAINING_LESSONS) {
      const distance = Math.hypot(position.x - lesson.station.x, position.z - lesson.station.z);
      if (distance <= radius && (!nearest || distance < nearest.distance)) nearest = { ...lesson, distance };
    }
    return nearest;
  }

  startLesson(id, position = { x: 0, z: 0 }, yaw = 0) {
    const lesson = TRAINING_LESSONS.find(item => item.id === id);
    if (!lesson) return null;
    this.activeLesson = lesson;
    this.progress = 0;
    this.startPosition = { x: Number(position.x) || 0, z: Number(position.z) || 0 };
    this.lastYaw = Number(yaw) || 0;
    this.turnRadians = 0;
    this.holdSeconds = 0;
    this.actions.clear();
    return this.snapshot();
  }

  recordAction(action) {
    if (!this.activeLesson) return false;
    if (this.activeLesson.id === 'controller' && ['jump', 'crouch'].includes(action)) this.actions.add(action);
    if (this.activeLesson.id === 'interface' && ['pause-open', 'pause-resume'].includes(action)) this.actions.add(action);
    return true;
  }

  update({ position = { x: 0, z: 0 }, yaw = 0, dt = 0, objectiveInside = false } = {}) {
    if (!this.activeLesson) return { completed: false, progress: 0, snapshot: this.snapshot() };
    const lesson = this.activeLesson;
    const delta = clamp(dt, 0, .1);
    if (lesson.id === 'movement') {
      const distance = Math.hypot(position.x - lesson.targetPosition.x, position.z - lesson.targetPosition.z);
      this.progress = distance <= lesson.target ? 1 : clamp(1 - distance / 8, 0, .99);
    } else if (lesson.id === 'camera') {
      this.turnRadians += Math.abs(angleDelta(this.lastYaw, yaw));
      this.lastYaw = yaw;
      this.progress = clamp(this.turnRadians / lesson.target, 0, 1);
    } else if (lesson.id === 'controller') {
      this.progress = clamp(this.actions.size / lesson.target, 0, 1);
    } else if (lesson.id === 'interface') {
      this.progress = clamp(this.actions.size / lesson.target, 0, 1);
    } else if (lesson.id === 'objective') {
      this.holdSeconds = objectiveInside ? this.holdSeconds + delta : 0;
      this.progress = clamp(this.holdSeconds / lesson.target, 0, 1);
    }
    if (this.progress < 1) return { completed: false, progress: this.progress, snapshot: this.snapshot() };
    const id = lesson.id;
    const newlyCompleted = !this.completed.has(id);
    this.completed.add(id);
    this.profile.trainingLessons[id] = true;
    this.profile.trainingCompleted = this.completed.size === TRAINING_LESSONS.length;
    this.activeLesson = null;
    this.progress = 1;
    return { completed: true, newlyCompleted, allCompleted: this.profile.trainingCompleted, lesson, progress: 1, snapshot: this.snapshot() };
  }

  snapshot() {
    return {
      activeLesson: this.activeLesson,
      progress: this.progress,
      completed: [...this.completed],
      completedCount: this.completed.size,
      totalLessons: TRAINING_LESSONS.length,
      trainingCompleted: this.profile.trainingCompleted === true,
    };
  }
}
