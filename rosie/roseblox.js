import * as THREE from 'three';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function overlapsXZ(x, z, radius, bounds) {
  return x + radius > bounds.min.x && x - radius < bounds.max.x
    && z + radius > bounds.min.z && z - radius < bounds.max.z;
}

class FirstPersonPlayer {
  constructor(world, options) {
    this.world = world;
    this.camera = options.camera;
    this.canvas = options.canvas;
    this.position = new THREE.Vector3(...(options.feet || [0, 0.08, 0]));
    this.velocity = new THREE.Vector3();
    this.height = options.height || 1.8;
    this.radius = options.radius || 0.32;
    this.walkSpeed = options.speed || 5.2;
    this.runSpeed = options.runSpeed || 8;
    this.jumpSpeed = options.jumpSpeed || 6.25;
    this.mouseSensitivity = options.sensitivity || 0.0022;
    this.lookSensitivityMultiplier = clamp(options.lookSensitivityMultiplier ?? 1, 0.1, 1);
    this.lockPointer = Boolean(options.lockPointer);
    this.gravity = world.gravity.y;
    this.enabled = false;
    this.active = false;
    this.grounded = world.colliders.some(bounds => Math.abs(this.position.y - bounds.max.y) < 0.12
      && overlapsXZ(this.position.x, this.position.z, this.radius, bounds));
    this.yaw = this.camera.rotation.y || 0;
    this.pitch = this.camera.rotation.x || 0;
    this.keys = new Set();
    this.keyboardBindings = options.keyboardBindings || { forward: 'KeyW', backward: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', crouch: 'ControlLeft', pause: 'Escape' };
    this.controller = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, actions: {} };
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.jumpWasDown = false;
    this.hadPointerLock = false;
    this._listenersAttached = false;

    this._keydown = event => {
      if (!this.enabled) return;
      if (event.code === this.keyboardBindings.jump || event.code === this.keyboardBindings.pause) event.preventDefault();
      if (event.code === this.keyboardBindings.pause) {
        this.active = false;
        this.keys.clear();
      }
      this.keys.add(event.code);
    };
    this._keyup = event => {
      this.keys.delete(event.code);
    };
    this._mousemove = event => {
      if (this.active && document.pointerLockElement === this.canvas) {
        this.mouseDX += event.movementX || 0;
        this.mouseDY += event.movementY || 0;
      }
    };
    this._pointerlockchange = () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked) this.hadPointerLock = true;
      else if (this.hadPointerLock && this.enabled && this.active) {
        this.active = false;
        this.keys.clear();
      }
    };
    this._canvasClick = () => {
      if (!this.enabled || !this.active || !this.lockPointer || !this.canvas?.requestPointerLock) return;
      try {
        const result = this.canvas.requestPointerLock();
        if (result?.catch) result.catch(() => {});
      } catch {}
    };
  }

  attachListeners() {
    if (this._listenersAttached) return;
    this._listenersAttached = true;
    addEventListener('keydown', this._keydown);
    addEventListener('keyup', this._keyup);
    addEventListener('mousemove', this._mousemove);
    document.addEventListener('pointerlockchange', this._pointerlockchange);
    this.canvas?.addEventListener('click', this._canvasClick);
  }

  detachListeners() {
    if (!this._listenersAttached) return;
    this._listenersAttached = false;
    removeEventListener('keydown', this._keydown);
    removeEventListener('keyup', this._keyup);
    removeEventListener('mousemove', this._mousemove);
    document.removeEventListener('pointerlockchange', this._pointerlockchange);
    this.canvas?.removeEventListener('click', this._canvasClick);
  }

  start() {
    this.enabled = true;
    this.active = true;
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.attachListeners();
    this.canvas?.focus?.();
  }

  stop() {
    this.active = false;
    this.enabled = false;
    this.keys.clear();
    this.velocity.set(0, 0, 0);
    this.controller = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, actions: {} };
    this.detachListeners();
    if (document.pointerLockElement === this.canvas && document.exitPointerLock) document.exitPointerLock();
  }

  setKeyboardBindings(bindings) {
    if (bindings && typeof bindings === 'object') this.keyboardBindings = { ...this.keyboardBindings, ...bindings };
  }

  setControllerInput(input) {
    this.controller = input || { moveX: 0, moveY: 0, lookX: 0, lookY: 0, actions: {} };
  }

  getActions() {
    return { ...(this.controller.actions || {}) };
  }

  collidesAt(x, y, z) {
    const bottom = y;
    const top = y + this.height;
    for (const bounds of this.world.colliders) {
      if (top <= bounds.min.y + 0.002 || bottom >= bounds.max.y - 0.002) continue;
      if (overlapsXZ(x, z, this.radius, bounds)) return true;
    }
    return false;
  }

  findLandingSurface(oldY, nextY) {
    let landing = null;
    for (const bounds of this.world.colliders) {
      if (!overlapsXZ(this.position.x, this.position.z, this.radius, bounds)) continue;
      const surface = bounds.max.y;
      if (surface <= oldY + 0.015 && nextY <= surface && surface > nextY - this.height) {
        if (landing === null || surface > landing) landing = surface;
      }
    }
    return landing;
  }

  _advance(dt) {
    if (!this.enabled || !this.active || dt <= 0) return;
    const step = Math.min(dt, 1 / 30);
    const actions = this.controller.actions || {};

    const lookSensitivity = this.mouseSensitivity * this.lookSensitivityMultiplier;
    this.yaw -= this.mouseDX * lookSensitivity;
    this.pitch -= this.mouseDY * lookSensitivity;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.yaw -= (this.controller.lookX || 0) * 2.25 * step * this.lookSensitivityMultiplier;
    this.pitch -= (this.controller.lookY || 0) * 2.25 * step * this.lookSensitivityMultiplier;
    this.pitch = clamp(this.pitch, -Math.PI * 0.48, Math.PI * 0.48);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    const keyForward = (this.keys.has(this.keyboardBindings.forward) ? 1 : 0)
      - (this.keys.has(this.keyboardBindings.backward) ? 1 : 0);
    const keySide = (this.keys.has(this.keyboardBindings.right) ? 1 : 0)
      - (this.keys.has(this.keyboardBindings.left) ? 1 : 0);
    const forward = clamp(keyForward + (this.controller.moveY || 0), -1, 1);
    const side = clamp(keySide + (this.controller.moveX || 0), -1, 1);
    const rawLength = Math.hypot(forward, side);
    const length = rawLength || 1;
    const inputMagnitude = Math.min(1, rawLength);
    const normForward = forward / length;
    const normSide = side / length;
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const moveX = forwardX * normForward + rightX * normSide;
    const moveZ = forwardZ * normForward + rightZ * normSide;
    const isCrouching = this.keys.has(this.keyboardBindings.crouch) || actions.crouch;
    const isSprinting = this.keys.has(this.keyboardBindings.sprint) || actions.sprint;
    const speed = isCrouching ? this.walkSpeed * 0.55 : isSprinting ? this.runSpeed : this.walkSpeed;
    const dx = moveX * speed * inputMagnitude * step;
    const dz = moveZ * speed * inputMagnitude * step;

    const oldX = this.position.x;
    const oldZ = this.position.z;
    const tryX = this.position.x + dx;
    if (!this.collidesAt(tryX, this.position.y, this.position.z)) this.position.x = tryX;
    const tryZ = this.position.z + dz;
    if (!this.collidesAt(this.position.x, this.position.y, tryZ)) this.position.z = tryZ;
    this.velocity.x = step > 0 ? (this.position.x - oldX) / step : 0;
    this.velocity.z = step > 0 ? (this.position.z - oldZ) / step : 0;

    const jumpDown = this.keys.has(this.keyboardBindings.jump) || Boolean(actions.jump);
    const oldY = this.position.y;
    if (this.grounded && this.velocity.y <= 0) {
      const stillSupported = this.world.colliders.some(bounds =>
        overlapsXZ(this.position.x, this.position.z, this.radius, bounds)
        && bounds.max.y <= oldY + 0.12
        && oldY - bounds.max.y <= 0.12,
      );
      if (stillSupported) this.velocity.y = 0;
      else this.grounded = false;
    }
    if (jumpDown && !this.jumpWasDown && this.grounded) {
      this.velocity.y = this.jumpSpeed;
      this.grounded = false;
    }
    this.jumpWasDown = jumpDown;

    if (!this.grounded || this.velocity.y > 0) this.velocity.y += this.gravity * step;
    let nextY = oldY + this.velocity.y * step;
    if (this.velocity.y <= 0) {
      const landing = this.findLandingSurface(oldY, nextY);
      if (landing !== null) {
        nextY = landing;
        this.velocity.y = 0;
        this.grounded = true;
      }
    } else if (this.collidesAt(this.position.x, nextY, this.position.z)) {
      nextY = oldY;
      this.velocity.y = 0;
    }
    this.position.y = nextY;
    const eyeHeight = isCrouching ? this.height * 0.66 : this.height * 0.88;
    this.camera.position.set(this.position.x, this.position.y + eyeHeight, this.position.z);
  }
}

export async function createWorld({ gravity = [0, -19.62, 0], fixedTimeStep = 1 / 60 } = {}) {
  const world = {
    gravity: new THREE.Vector3(...gravity),
    fixedTimeStep,
    colliders: [],
    players: [],
    addStaticMesh(mesh) {
      mesh.updateMatrixWorld(true);
      this.colliders.push(new THREE.Box3().setFromObject(mesh).clone());
    },
    async addPlayer(options) {
      const player = new FirstPersonPlayer(this, options);
      this.players.push(player);
      return player;
    },
    advance(dt) {
      const safeDelta = Math.max(0, Math.min(Number(dt) || 0, 0.1));
      const steps = Math.max(1, Math.ceil(safeDelta / fixedTimeStep));
      const step = safeDelta / steps;
      for (let i = 0; i < steps; i++) {
        for (const player of this.players) player._advance(step);
      }
    },
  };
  return world;
}
