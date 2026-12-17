export type ActionId = 'up' | 'down' | 'left' | 'right' | 'fire' | 'dash' | 'skill' | 'ult' | 'pause' | 'mute';

export const ACTION_ORDER: ActionId[] = ['up', 'down', 'left', 'right', 'fire', 'dash', 'skill', 'ult', 'pause', 'mute'];

export const ACTION_LABELS: Record<ActionId, string> = {
  up: 'Move up',
  down: 'Move down',
  left: 'Move left',
  right: 'Move right',
  fire: 'Fire',
  dash: 'Phase Dash',
  skill: 'Ship skill',
  ult: 'Ultimate',
  pause: 'Pause',
  mute: 'Mute',
};

export type Bindings = Record<ActionId, string>;

export const DEFAULT_BINDINGS: Bindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  fire: 'Space',
  dash: 'ShiftLeft',
  skill: 'KeyQ',
  ult: 'KeyE',
  pause: 'Escape',
  mute: 'KeyM',
};

/** Fixed alternates that are always accepted for movement (Classic compatibility). */
export const MOVE_ALTERNATES = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
} as const;

export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  if (code === 'ShiftLeft') return 'L-SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'ControlLeft') return 'L-CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  if (code === 'AltLeft') return 'L-ALT';
  if (code === 'AltRight') return 'R-ALT';
  const map: Record<string, string> = {
    Space: 'SPACE',
    Escape: 'ESC',
    Enter: 'ENTER',
    Tab: 'TAB',
    Backspace: 'BACKSPACE',
    CapsLock: 'CAPS',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Semicolon: ';',
    Quote: "'",
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Minus: '-',
    Equal: '=',
    Backquote: '`',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
  };
  return map[code] ?? code.toUpperCase();
}
