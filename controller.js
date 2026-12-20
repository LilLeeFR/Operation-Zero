const STORAGE_KEY = 'operation-zero-controller-settings';

const DEFAULT_MAPPING = {
  fire: 7,
  aim: 6,
  jump: 0,
  crouch: 1,
  reload: 2,
  switchWeapon: 3,
  tactical: 4,
  lethal: 5,
  sprint: 10,
  melee: 11,
  pause: 9,
};

const ACTIONS = Object.keys(DEFAULT_MAPPING);

export function readGamepads(source = globalThis.navigator) {
  try {
    const pads = source?.getGamepads?.();
    return pads ? Array.from(pads).filter(Boolean) : [];
  } catch {
    // Browsers can temporarily reject Gamepad API access while the document
    // loses focus or a device reconnects. Keep polling so recovery is possible.
    return [];
  }
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function finiteNumber(value) {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  } catch {
    return null;
  }
}

export function normalizeControllerDeadZone(value, fallback = 0.16) {
  const parsed = finiteNumber(value);
  const defaultValue = finiteNumber(fallback);
  const safeFallback = defaultValue !== null ? clamp(defaultValue, 0.05, 0.4) : 0.16;
  return parsed !== null ? clamp(parsed, 0.05, 0.4) : safeFallback;
}

function safeSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') throw new Error('invalid controller settings');
    const mapping = { ...DEFAULT_MAPPING };
    for (const action of ACTIONS) {
      const value = Number(saved.mapping?.[action]);
      if (Number.isInteger(value) && value >= 0 && value <= 31) mapping[action] = value;
    }
    return {
      mapping,
      deadZone: normalizeControllerDeadZone(saved.deadZone),
      sensitivity: clamp(Number(saved.sensitivity) || 1, 0.35, 2.5),
      vibration: saved.vibration !== false,
      invertY: saved.invertY === true,
    };
  } catch {
    return { mapping: { ...DEFAULT_MAPPING }, deadZone: 0.16, sensitivity: 1, vibration: true, invertY: false };
  }
}

function applyDeadZone(x, y, deadZone) {
  deadZone = normalizeControllerDeadZone(deadZone);
  const safeX = finiteNumber(x) ?? 0;
  const safeY = finiteNumber(y) ?? 0;
  const magnitude = Math.hypot(safeX, safeY);
  if (magnitude <= deadZone || magnitude === 0) return { x: 0, y: 0 };
  const scaled = Math.min(1, (magnitude - deadZone) / (1 - deadZone));
  return { x: (safeX / magnitude) * scaled, y: (safeY / magnitude) * scaled };
}

export function normalizeGamepadAxis(value) {
  const axis = finiteNumber(value);
  return axis !== null ? clamp(axis, -1, 1) : 0;
}

export function normalizeGamepadButtonValue(button) {
  try {
    const value = finiteNumber(button?.value);
    return value !== null ? clamp(value, 0, 1) : (button?.pressed ? 1 : 0);
  } catch {
    return 0;
  }
}

export function selectConnectedGamepad(pads, current = null) {
  const connected = Array.from(pads || []).filter(candidate => candidate?.connected);
  if (current) {
    const match = connected.find(candidate => candidate.index === current.index &&
      (!current.id || !candidate.id || candidate.id === current.id));
    if (match) return match;
  }
  return connected[0] || null;
}

export class GamepadController {
  constructor() {
    this.settings = safeSettings();
    this.gamepad = null;
    this.running = false;
    this.frameId = 0;
    this.lastNav = { x: 0, y: 0, at: 0 };
    this.remappingAction = null;
    this.inputSource = 'keyboard';
    this.listeners = new Map();
    this.previousButtons = [];
    this.state = this.emptyState();
    this._onKeyboardInput = () => this.setInputSource('keyboard');
    this._onPointerInput = () => this.setInputSource('keyboard');
    this._onConnected = event => {
      const connected = event?.gamepad;
      if (!connected || !Number.isInteger(connected.index) || connected.index < 0) return;
      this.gamepad = connected;
      this.emit('connection', { connected: true, id: connected.id || '' });
    };
    this._onDisconnected = event => {
      const disconnected = event?.gamepad;
      if (!this.gamepad || !disconnected || !Number.isInteger(disconnected.index) || disconnected.index < 0) return;
      const matchesCurrent = !this.gamepad || (
        disconnected?.index === this.gamepad.index &&
        (!disconnected?.id || !this.gamepad.id || disconnected.id === this.gamepad.id)
      );
      if (matchesCurrent) {
        this.gamepad = null;
        this.resetInputState('disconnect');
        this.cancelRemap();
        this.setInputSource('keyboard');
        this.emit('connection', { connected: false, id: disconnected?.id || '' });
      }
    };
    this._onVisibilityChange = () => {
      if (globalThis.document?.hidden) {
        this.resetInputState('hidden');
        this.cancelRemap();
        this.setInputSource('keyboard');
      } else {
        // A held button must not become a synthetic fresh press after resume.
        this.previousButtons = [];
        this.lastNav = { x: 0, y: 0, at: 0 };
        this.emit('inputreset', { reason: 'visible' });
      }
    };
  }

  emptyState() {
    return {
      connected: false,
      id: '',
      moveX: 0,
      moveY: 0,
      lookX: 0,
      lookY: 0,
      actions: Object.fromEntries(ACTIONS.map(action => [action, false])),
      pressed: Object.fromEntries(ACTIONS.map(action => [action, false])),
      buttonValues: [],
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    addEventListener('gamepadconnected', this._onConnected);
    addEventListener('gamepaddisconnected', this._onDisconnected);
    addEventListener('keydown', this._onKeyboardInput, true);
    addEventListener('pointerdown', this._onPointerInput, true);
    addEventListener('mousemove', this._onPointerInput, true);
    globalThis.document?.addEventListener?.('visibilitychange', this._onVisibilityChange);
    this.frameId = requestAnimationFrame(() => this.poll());
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    removeEventListener('gamepadconnected', this._onConnected);
    removeEventListener('gamepaddisconnected', this._onDisconnected);
    removeEventListener('keydown', this._onKeyboardInput, true);
    removeEventListener('pointerdown', this._onPointerInput, true);
    removeEventListener('mousemove', this._onPointerInput, true);
    globalThis.document?.removeEventListener?.('visibilitychange', this._onVisibilityChange);
    this.resetInputState('stopped');
  }

  resetInputState(reason = 'reset') {
    const connected = Boolean(this.gamepad);
    const id = this.gamepad?.id || '';
    this.state = { ...this.emptyState(), connected, id };
    this.previousButtons = [];
    this.lastNav = { x: 0, y: 0, at: 0 };
    this.emit('inputreset', { reason });
  }

  setInputSource(source) {
    if (this.inputSource === source) return;
    this.inputSource = source;
    this.emit('inputsource', source);
  }

  on(name, callback) {
    if (typeof name !== 'string' || !name || typeof callback !== 'function') return () => {};
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    const callbacks = this.listeners.get(name);
    callbacks.add(callback);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      callbacks.delete(callback);
      if (!callbacks.size && this.listeners.get(name) === callbacks) this.listeners.delete(name);
    };
  }

  emit(name, detail) {
    const callbacks = this.listeners.get(name);
    if (!callbacks?.size) return;
    for (const callback of [...callbacks]) {
      try { callback(detail); }
      catch (error) { try { console.error('Operation Zero controller listener failed:', error); } catch {} }
    }
  }

  getStatus() {
    return this.gamepad ? `CONNECTED · ${this.gamepad.id || 'STANDARD GAMEPAD'}` : 'NO CONTROLLER DETECTED';
  }

  getSettings() {
    return {
      mapping: { ...this.settings.mapping },
      deadZone: this.settings.deadZone,
      sensitivity: this.settings.sensitivity,
      vibration: this.settings.vibration,
      invertY: this.settings.invertY,
    };
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (error) {
      console.warn('Controller settings could not be saved.', error);
    }
    this.emit('settings', this.getSettings());
  }

  setSetting(name, value) {
    if (!['deadZone', 'sensitivity', 'vibration', 'invertY'].includes(name)) return this.getSettings();
    if (name === 'deadZone') this.settings.deadZone = normalizeControllerDeadZone(value);
    if (name === 'sensitivity') this.settings.sensitivity = clamp(finiteNumber(value) || 1, 0.35, 2.5);
    if (name === 'vibration') this.settings.vibration = Boolean(value);
    if (name === 'invertY') this.settings.invertY = Boolean(value);
    this.saveSettings();
    return this.getSettings();
  }

  beginRemap(action) {
    if (!ACTIONS.includes(action)) return false;
    this.remappingAction = action;
    this.emit('remapping', { action });
    return true;
  }

  cancelRemap() {
    const action = this.remappingAction;
    this.remappingAction = null;
    if (action) this.emit('remapped', { action, cancelled: true });
  }

  getGameplayInput() {
    return {
      moveX: this.state.moveX,
      moveY: this.state.moveY,
      lookX: this.state.lookX,
      lookY: this.state.lookY,
      actions: { ...this.state.actions },
      pressed: { ...this.state.pressed },
    };
  }

  get connected() {
    return Boolean(this.gamepad);
  }

  poll() {
    if (!this.running) return;
    const pads = readGamepads();
    if (globalThis.document?.hidden) {
      const activeActions = Object.values(this.state.actions || {}).some(Boolean) ||
        Object.values(this.state.pressed || {}).some(Boolean);
      const activeAxes = Boolean(this.state.moveX || this.state.moveY || this.state.lookX || this.state.lookY);
      if (activeActions || activeAxes || this.previousButtons.some(Boolean)) this.resetInputState('hidden-poll');
      this.frameId = requestAnimationFrame(() => this.poll());
      return;
    }
    const pad = selectConnectedGamepad(pads, this.gamepad);
    if (pad && (!this.gamepad || this.gamepad.index !== pad.index || this.gamepad.id !== pad.id)) {
      this.gamepad = pad;
      this.previousButtons = [];
      this.lastNav = { x: 0, y: 0, at: 0 };
      this.state = { ...this.emptyState(), connected: true, id: pad.id || 'STANDARD GAMEPAD' };
      this.emit('connection', { connected: true, id: pad.id });
    } else if (!pad && this.gamepad) {
      const oldId = this.gamepad.id;
      this.gamepad = null;
      this.state = this.emptyState();
      this.previousButtons = [];
      this.cancelRemap();
      // Keep the visible prompts and navigation mode in sync even when the
      // browser misses a gamepaddisconnected event and polling detects it.
      this.setInputSource('keyboard');
      this.emit('connection', { connected: false, id: oldId });
    }

    if (pad) this.readPad(pad);
    this.frameId = requestAnimationFrame(() => this.poll());
  }

  readPad(pad) {
    const buttons = Array.isArray(pad?.buttons) ? pad.buttons : [];
    const axes = Array.isArray(pad?.axes) ? pad.axes : [];
    const axis = index => {
      return normalizeGamepadAxis(axes[index]);
    };
    const buttonValues = buttons.map(button => {
      return normalizeGamepadButtonValue(button);
    });
    const rawPressed = buttons.map((button, index) => Boolean(button?.pressed || buttonValues[index] > 0.55));
    const rising = rawPressed.map((pressed, index) => pressed && !this.previousButtons[index]);
    const isRemapping = Boolean(this.remappingAction);
    if (rawPressed.some(Boolean) || axes.some((_, index) => Math.abs(axis(index)) > 0.18)) this.setInputSource('controller');
    this.previousButtons = rawPressed;

    if (this.remappingAction) {
      const index = rising.findIndex((pressed, buttonIndex) => pressed && buttonIndex <= 31);
      if (index >= 0) {
        const action = this.remappingAction;
        this.settings.mapping[action] = index;
        this.remappingAction = null;
        this.saveSettings();
        this.emit('remapped', { action, index });
      }
    }

    const left = applyDeadZone(axis(0), axis(1), this.settings.deadZone);
    const right = applyDeadZone(axis(2), axis(3), this.settings.deadZone);
    const actions = {};
    const pressed = {};
    for (const action of ACTIONS) {
      const buttonIndex = this.settings.mapping[action];
      const value = buttonValues[buttonIndex] || 0;
      actions[action] = value > 0.45;
      pressed[action] = Boolean(rising[buttonIndex]);
      if (pressed[action] && !isRemapping) this.emit('buttonpress', { action, index: buttonIndex });
      if (pressed[action] && action === 'pause' && !isRemapping) this.emit('pausepress', { action });
    }

    this.state = {
      connected: true,
      id: pad.id || 'STANDARD GAMEPAD',
      moveX: left.x,
      moveY: -left.y,
      lookX: right.x * this.settings.sensitivity,
      lookY: right.y * this.settings.sensitivity * (this.settings.invertY ? -1 : 1),
      actions,
      pressed,
      buttonValues,
    };

    if (isRemapping) {
      this.lastNav = { x: 0, y: 0, at: 0 };
      return;
    }

    const now = performance.now();
    const dpadX = (rawPressed[15] ? 1 : 0) - (rawPressed[14] ? 1 : 0);
    const dpadY = (rawPressed[13] ? 1 : 0) - (rawPressed[12] ? 1 : 0);
    const navX = dpadX || (Math.abs(left.x) > 0.58 ? Math.sign(left.x) : 0);
    const navY = dpadY || (Math.abs(left.y) > 0.58 ? -Math.sign(left.y) : 0);
    const navChanged = navX !== this.lastNav.x || navY !== this.lastNav.y;
    if ((navX || navY) && (navChanged || now >= this.lastNav.at)) {
      if (navY) this.emit('navigate', navY);
      if (navX) this.emit('navigateHorizontal', navX);
      this.lastNav = { x: navX, y: navY, at: now + (navChanged ? 280 : 115) };
    } else if (!navX && !navY) {
      this.lastNav = { x: 0, y: 0, at: 0 };
    }
  }

  async rumble(intensity = 0.5, duration = 120) {
    try {
      const gamepad = this.gamepad;
      if (!this.settings.vibration || !gamepad) return false;
      const actuator = gamepad.vibrationActuator;
      if (!actuator || typeof actuator.playEffect !== 'function') return false;
      const requestedIntensity = finiteNumber(intensity);
      const requestedDuration = finiteNumber(duration);
      const strength = requestedIntensity !== null ? clamp(requestedIntensity, 0, 1) : 0.5;
      const milliseconds = requestedDuration !== null ? clamp(requestedDuration, 0, 1000) : 120;
      if (strength <= 0 || milliseconds <= 0) return false;
      await actuator.playEffect('dual-rumble', {
        duration: milliseconds,
        strongMagnitude: strength,
        weakMagnitude: strength * 0.65,
      });
      return true;
    } catch {
      return false;
    }
  }
}
