import type { Texture } from 'pixi.js';

export function ce<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function btn(
  label: string,
  cls: string,
  onClick: (e: MouseEvent) => void,
  opts: {
    title?: string;
    disabled?: boolean;
    autofocus?: boolean;
    focusKey?: string;
    id?: string;
    type?: 'button';
  } = {},
): HTMLButtonElement {
  const b = ce('button', cls, label);
  b.type = opts.type ?? 'button';
  if (opts.title) b.title = opts.title;
  if (opts.disabled) b.disabled = true;
  if (opts.autofocus) b.dataset.autofocus = '1';
  if (opts.focusKey) b.dataset.focusKey = opts.focusKey;
  if (opts.id) b.id = opts.id;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick(e);
  });
  return b;
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}

export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function hexCss(n: number): string {
  return `#${(n >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
}

/** Menu art uses the same canvas textures and per-hull colors as flight. */
export function portrait(texture: Texture, tint: number, size: number): HTMLCanvasElement {
  const canvas = ce('canvas', 'portrait');
  canvas.setAttribute('aria-hidden', 'true');
  const side = Math.ceil(size * Math.min(2, window.devicePixelRatio));
  canvas.width = canvas.height = side;
  canvas.style.setProperty('--portrait-size', `${size}px`);
  const ctx = canvas.getContext('2d')!;
  const source = texture.source.resource as HTMLCanvasElement;
  ctx.drawImage(source, 0, 0, side, side);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = hexCss(tint);
  ctx.fillRect(0, 0, side, side);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(source, 0, 0, side, side);
  return canvas;
}

export function stars(n: number, max = 3): string {
  return '★'.repeat(Math.max(0, Math.min(max, n))) + '☆'.repeat(Math.max(0, max - Math.max(0, n)));
}

export function field(label: string, control: HTMLElement, hint?: string): HTMLElement {
  const wrap = ce('label', 'field');
  const lab = ce('span', 'field-label', label);
  wrap.append(lab, control);
  if (hint) wrap.append(ce('span', 'field-hint', hint));
  return wrap;
}

export function selectBox(
  options: Array<{ value: string; label: string; disabled?: boolean }>,
  value: string,
  onChange: (v: string) => void,
): HTMLSelectElement {
  const sel = document.createElement('select');
  sel.className = 'input';
  for (const o of options) {
    const opt = document.createElement('option');
    opt.value = o.value;
    opt.textContent = o.label;
    if (o.disabled) opt.disabled = true;
    if (o.value === value) opt.selected = true;
    sel.append(opt);
  }
  sel.addEventListener('change', () => onChange(sel.value));
  return sel;
}

export function checkbox(label: string, checked: boolean, onChange: (v: boolean) => void): HTMLElement {
  const wrap = ce('label', 'check-field');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.addEventListener('change', () => onChange(input.checked));
  wrap.append(input, ce('span', '', label));
  return wrap;
}

export function rangeField(
  label: string,
  min: number,
  max: number,
  step: number,
  value: number,
  display: (v: number) => string,
  onChange: (v: number) => void,
): HTMLElement {
  const wrap = ce('label', 'range-field');
  const head = ce('div', 'range-head');
  const lbl = ce('span', 'field-label', label);
  const val = ce('span', 'range-val', display(value));
  head.append(lbl, val);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.className = 'range';
  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = display(v);
    onChange(v);
  });
  wrap.append(head, input);
  return wrap;
}
