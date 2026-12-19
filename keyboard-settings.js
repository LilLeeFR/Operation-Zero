const STORAGE_KEY = 'operation-zero-keyboard-settings';

export const DEFAULT_KEYBOARD_BINDINGS = Object.freeze({
  forward: 'KeyW',
  backward: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  sprint: 'ShiftLeft',
  crouch: 'ControlLeft',
  reload: 'KeyR',
  switchWeapon: 'KeyQ',
  interact: 'KeyE',
  tactical: 'KeyG',
  lethal: 'KeyF',
  pause: 'Escape',
});

export const KEYBOARD_ACTIONS = Object.freeze({
  forward: 'MOVE FORWARD',
  backward: 'MOVE BACKWARD',
  left: 'MOVE LEFT',
  right: 'MOVE RIGHT',
  jump: 'JUMP',
  sprint: 'SPRINT',
  crouch: 'CROUCH',
  reload: 'RELOAD',
  switchWeapon: 'SWITCH WEAPON',
  interact: 'INTERACT',
  tactical: 'TACTICAL EQUIPMENT',
  lethal: 'LETHAL EQUIPMENT',
  pause: 'PAUSE',
});

export function normalizeKeyboardBindings(value) {
  const bindings = { ...DEFAULT_KEYBOARD_BINDINGS };
  for (const action of Object.keys(DEFAULT_KEYBOARD_BINDINGS)) {
    const code = value?.[action];
    if (typeof code === 'string' && code.length > 0 && code.length <= 40) bindings[action] = code;
  }
  const used = new Set();
  const fallbackCodes = ['F13', 'F14', 'F15', 'F16', 'F17', 'F18', 'F19', 'F20', 'F21', 'F22', 'F23', 'F24'];
  for (const action of Object.keys(bindings)) {
    if (used.has(bindings[action])) {
      const preferred = DEFAULT_KEYBOARD_BINDINGS[action];
      bindings[action] = !used.has(preferred)
        ? preferred
        : fallbackCodes.find(code => !used.has(code));
    }
    used.add(bindings[action]);
  }
  return bindings;
}

export function loadKeyboardBindings(storage) {
  try {
    storage ??= globalThis.localStorage;
    return normalizeKeyboardBindings(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return { ...DEFAULT_KEYBOARD_BINDINGS };
  }
}

let current = loadKeyboardBindings();
let remappingAction = null;

export function getKeyboardBindings() { return { ...current }; }
export function getKeyboardRemapping() { return remappingAction; }
export function beginKeyboardRemap(action) {
  if (!Object.hasOwn(KEYBOARD_ACTIONS, action)) return false;
  remappingAction = action;
  return true;
}
export function cancelKeyboardRemap() {
  const action = remappingAction;
  remappingAction = null;
  return action;
}
function persist(storage) {
  try {
    storage ??= globalThis.localStorage;
    storage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {}
}
export function setKeyboardBinding(action, code, storage) {
  if (!Object.hasOwn(KEYBOARD_ACTIONS, action) || typeof code !== 'string' || !code || code.length > 40) return { ok: false, reason: 'invalid' };
  const conflict = Object.keys(current).find(key => key !== action && current[key] === code);
  if (conflict) return { ok: false, reason: 'conflict', conflict };
  current = { ...current, [action]: code };
  remappingAction = null;
  persist(storage);
  return { ok: true, action, code };
}
export function resetKeyboardBindings(storage) {
  current = { ...DEFAULT_KEYBOARD_BINDINGS };
  remappingAction = null;
  persist(storage);
  return getKeyboardBindings();
}
export function formatKeyCode(code) {
  const labels = {
    Space: 'SPACE', Escape: 'ESC', ShiftLeft: 'LEFT SHIFT', ShiftRight: 'RIGHT SHIFT',
    ControlLeft: 'LEFT CTRL', ControlRight: 'RIGHT CTRL', AltLeft: 'LEFT ALT', AltRight: 'RIGHT ALT',
    ArrowUp: 'UP ARROW', ArrowDown: 'DOWN ARROW', ArrowLeft: 'LEFT ARROW', ArrowRight: 'RIGHT ARROW',
    Backspace: 'BACKSPACE', Enter: 'ENTER', Tab: 'TAB', CapsLock: 'CAPS LOCK',
  };
  if (labels[code]) return labels[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6).toUpperCase();
  return code.replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase();
}
