import { DEFAULT_BINDINGS, MOVE_ALTERNATES, type ActionId, type Bindings } from './content/controls';

export class Input {
  readonly keys = new Set<string>();
  private justPressed = new Set<string>();
  readonly mouse = { x: 0, y: 0, down: false, rightDown: false };
  private rightClicked = false;
  private bindings: Bindings = { ...DEFAULT_BINDINGS };

  /** Set while the settings screen is listening for a new key binding. */
  bindCapture: ((code: string) => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('mouseleave', this.onMouseLeave);
  }

  setBindings(b: Bindings): void {
    this.bindings = { ...b };
  }

  getBindings(): Bindings {
    return { ...this.bindings };
  }

  beginCapture(cb: (code: string) => void): void {
    this.bindCapture = cb;
    this.clearHeld();
  }

  private isFormTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.bindCapture) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const cb = this.bindCapture;
      this.bindCapture = null;
      cb(code);
      return;
    }
    if (this.isFormTarget(e.target)) return;
    const t = e.target;
    const isButton = t instanceof HTMLElement && (t.tagName === 'BUTTON' || t.tagName === 'A' || t.tagName === 'SUMMARY');
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      if (!(isButton && code === 'Space')) e.preventDefault();
    }
    if (!this.keys.has(code)) this.justPressed.add(code);
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
    if (e.target === this.canvas) {
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) {
        this.mouse.rightDown = true;
        this.rightClicked = true;
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouse.down = false;
    if (e.button === 2) this.mouse.rightDown = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onMouseLeave = (): void => {
    // keep last aim position
  };

  private onBlur = (): void => {
    this.clearHeld();
  };

  clearHeld(): void {
    this.keys.clear();
    this.justPressed.clear();
    this.mouse.down = false;
    this.mouse.rightDown = false;
    this.rightClicked = false;
  }

  /** True once for a right-mouse click, even if press+release happen within one frame. */
  wasRightClicked(): boolean {
    return this.rightClicked;
  }

  isDown(...codes: string[]): boolean {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  wasPressed(...codes: string[]): boolean {
    for (const c of codes) if (this.justPressed.has(c)) return true;
    return false;
  }

  endFrame(): void {
    this.justPressed.clear();
    this.rightClicked = false;
  }

  private alternateBindings(action: ActionId): string[] {
    if (action === 'dash' && (this.bindings.dash === 'ShiftLeft' || this.bindings.dash === 'ShiftRight')) {
      return ['ShiftLeft', 'ShiftRight'];
    }
    return [this.bindings[action]];
  }

  actionDown(action: ActionId): boolean {
    for (const code of this.alternateBindings(action)) if (this.keys.has(code)) return true;
    return false;
  }

  actionPressed(action: ActionId): boolean {
    for (const code of this.alternateBindings(action)) if (this.justPressed.has(code)) return true;
    return false;
  }

  /** Direction from movement bindings (+ arrow alternates), normalized. */
  getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.isDown(this.bindings.left, ...MOVE_ALTERNATES.left)) x -= 1;
    if (this.isDown(this.bindings.right, ...MOVE_ALTERNATES.right)) x += 1;
    if (this.isDown(this.bindings.up, ...MOVE_ALTERNATES.up)) y -= 1;
    if (this.isDown(this.bindings.down, ...MOVE_ALTERNATES.down)) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }
}
