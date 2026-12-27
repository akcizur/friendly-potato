export type KeyboardActionId =
  | 'moveForward'
  | 'moveBackward'
  | 'moveLeft'
  | 'moveRight'
  | 'sprint'
  | 'jump'
  | 'crouch'
  | 'interact'
  | 'attack'
  | 'block'
  | 'camLeft'
  | 'camRight'
  | 'camReset'
  | 'pause';

export type GamepadActionId =
  | 'jump'
  | 'attack'
  | 'interact'
  | 'crouch'
  | 'sprint'
  | 'block'
  | 'camLeft'
  | 'camRight'
  | 'camReset'
  | 'pause';

export type KeyBindings = Record<KeyboardActionId, string>;
export type GamepadBindings = Record<GamepadActionId, number>;

export interface ActionMeta {
  id: KeyboardActionId;
  label: string;
  group: 'Pohyb' | 'Akce' | 'Kamera' | 'Systém';
}

export const KEYBOARD_ACTION_LIST: ActionMeta[] = [
  { id: 'moveForward', label: 'Vpřed', group: 'Pohyb' },
  { id: 'moveBackward', label: 'Vzad', group: 'Pohyb' },
  { id: 'moveLeft', label: 'Vlevo', group: 'Pohyb' },
  { id: 'moveRight', label: 'Vpravo', group: 'Pohyb' },
  { id: 'sprint', label: 'Sprint / Běh', group: 'Pohyb' },
  { id: 'crouch', label: 'Podřep', group: 'Pohyb' },
  { id: 'jump', label: 'Skok', group: 'Akce' },
  { id: 'interact', label: 'Interakce', group: 'Akce' },
  { id: 'attack', label: 'Úder', group: 'Akce' },
  { id: 'block', label: 'Kryt', group: 'Akce' },
  { id: 'camLeft', label: 'Kamera vlevo', group: 'Kamera' },
  { id: 'camRight', label: 'Kamera vpravo', group: 'Kamera' },
  { id: 'camReset', label: 'Reset kamery', group: 'Kamera' },
  { id: 'pause', label: 'Pauza / Menu', group: 'Systém' },
];

export interface GamepadActionMeta {
  id: GamepadActionId;
  label: string;
}

export const GAMEPAD_ACTION_LIST: GamepadActionMeta[] = [
  { id: 'jump', label: 'Skok' },
  { id: 'interact', label: 'Interakce' },
  { id: 'attack', label: 'Úder' },
  { id: 'crouch', label: 'Podřep' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'block', label: 'Kryt' },
  { id: 'camLeft', label: 'Kamera vlevo' },
  { id: 'camRight', label: 'Kamera vpravo' },
  { id: 'camReset', label: 'Reset kamery' },
  { id: 'pause', label: 'Pauza' },
];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  moveForward: 'KeyW',
  moveBackward: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  jump: 'Space',
  crouch: 'KeyG',
  interact: 'KeyE',
  attack: 'KeyF',
  block: 'KeyQ',
  camLeft: 'KeyZ',
  camRight: 'KeyX',
  camReset: 'Home',
  pause: 'KeyP',
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  jump: 0,
  attack: 1,
  interact: 2,
  crouch: 3,
  camLeft: 4,
  camRight: 5,
  sprint: 6,
  block: 7,
  pause: 9,
  camReset: 11,
};

const STORAGE_KEY_KB = 'mac.keybindings.v1';
const STORAGE_KEY_GP = 'mac.gamepadbindings.v1';

export function loadKeyBindings(): KeyBindings {
  if (typeof window === 'undefined') return { ...DEFAULT_KEY_BINDINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_KB);
    if (!raw) return { ...DEFAULT_KEY_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<KeyBindings>;
    return { ...DEFAULT_KEY_BINDINGS, ...parsed };
  } catch {
    return { ...DEFAULT_KEY_BINDINGS };
  }
}

export function saveKeyBindings(bindings: KeyBindings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_KB, JSON.stringify(bindings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGamepadBindings(): GamepadBindings {
  if (typeof window === 'undefined') return { ...DEFAULT_GAMEPAD_BINDINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_GP);
    if (!raw) return { ...DEFAULT_GAMEPAD_BINDINGS };
    const parsed = JSON.parse(raw) as Partial<GamepadBindings>;
    return { ...DEFAULT_GAMEPAD_BINDINGS, ...parsed };
  } catch {
    return { ...DEFAULT_GAMEPAD_BINDINGS };
  }
}

export function saveGamepadBindings(bindings: GamepadBindings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_GP, JSON.stringify(bindings));
  } catch {
    // ignore storage quota errors
  }
}

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'Space';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
    case 'ControlLeft':
    case 'ControlRight':
      return 'Ctrl';
    case 'AltLeft':
    case 'AltRight':
      return 'Alt';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'Escape':
      return 'Esc';
    default:
      return code;
  }
}

export function formatGamepadButton(index: number): string {
  switch (index) {
    case 0:
      return 'A / ✕';
    case 1:
      return 'B / ○';
    case 2:
      return 'X / □';
    case 3:
      return 'Y / △';
    case 4:
      return 'LB / L1';
    case 5:
      return 'RB / R1';
    case 6:
      return 'LT / L2';
    case 7:
      return 'RT / R2';
    case 8:
      return 'View';
    case 9:
      return 'Menu';
    case 10:
      return 'L3';
    case 11:
      return 'R3';
    case 12:
      return 'D↑';
    case 13:
      return 'D↓';
    case 14:
      return 'D←';
    case 15:
      return 'D→';
    default:
      return `BTN ${index}`;
  }
}

export function findKeyConflicts(bindings: KeyBindings): Record<KeyboardActionId, KeyboardActionId[]> {
  const byCode = new Map<string, KeyboardActionId[]>();
  (Object.keys(bindings) as KeyboardActionId[]).forEach((action) => {
    const code = bindings[action];
    const list = byCode.get(code) ?? [];
    list.push(action);
    byCode.set(code, list);
  });
  const conflicts = {} as Record<KeyboardActionId, KeyboardActionId[]>;
  (Object.keys(bindings) as KeyboardActionId[]).forEach((action) => {
    const peers = byCode.get(bindings[action]) ?? [];
    conflicts[action] = peers.filter((p) => p !== action);
  });
  return conflicts;
}

export function findGamepadConflicts(bindings: GamepadBindings): Record<GamepadActionId, GamepadActionId[]> {
  const byBtn = new Map<number, GamepadActionId[]>();
  (Object.keys(bindings) as GamepadActionId[]).forEach((action) => {
    const btn = bindings[action];
    const list = byBtn.get(btn) ?? [];
    list.push(action);
    byBtn.set(btn, list);
  });
  const conflicts = {} as Record<GamepadActionId, GamepadActionId[]>;
  (Object.keys(bindings) as GamepadActionId[]).forEach((action) => {
    const peers = byBtn.get(bindings[action]) ?? [];
    conflicts[action] = peers.filter((p) => p !== action);
  });
  return conflicts;
}
