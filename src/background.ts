import { Container, Graphics, Sprite, TilingSprite } from 'pixi.js';
import type { GameTextures } from './textures';

const TAU = Math.PI * 2;

function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

interface StarDef {
  sprite: Sprite;
  nx: number;
  ny: number;
  speed: number;
  phase: number;
  baseAlpha: number;
  baseScale: number;
  slot: number;
  sparkle: boolean;
}

interface StreakDef {
  sprite: Sprite;
  nx: number;
  ny: number;
  speed: number;
  phase: number;
  alpha: number;
}

export class Background {
  readonly container = new Container();
  readonly vignette: Sprite;

  private readonly textures: GameTextures;
  private backdrop: Sprite;
  private grid: TilingSprite;
  private wispA: Sprite;
  private wispB: Sprite;
  private blobA: Sprite;
  private blobB: Sprite;
  private blobC: Sprite;
  private planet: Sprite;
  private pulse: Sprite;
  private sheen: Sprite;
  private frameG = new Graphics();
  private stars: StarDef[] = [];
  private streaks: StreakDef[] = [];
  private starTints: number[] = [0xffffff];
  private time = 0;
  private w = 0;
  private h = 0;
  private sectorColor = 0x59d7ff;
  private combat = false;
  private insetX = 0;
  private insetY = 0;

  constructor(textures: GameTextures) {
    this.textures = textures;
    this.backdrop = new Sprite(textures.backdrop);
    this.container.addChild(this.backdrop);

    this.wispA = new Sprite(textures.nebulaWisp);
    this.wispA.anchor.set(0.5);
    this.wispA.blendMode = 'add';
    this.container.addChild(this.wispA);

    this.wispB = new Sprite(textures.nebulaWisp);
    this.wispB.anchor.set(0.5);
    this.wispB.blendMode = 'add';
    this.container.addChild(this.wispB);

    this.blobA = new Sprite(textures.nebula);
    this.blobA.anchor.set(0.5);
    this.blobA.blendMode = 'add';
    this.container.addChild(this.blobA);

    this.blobB = new Sprite(textures.nebula);
    this.blobB.anchor.set(0.5);
    this.blobB.blendMode = 'add';
    this.container.addChild(this.blobB);

    this.blobC = new Sprite(textures.nebula);
    this.blobC.anchor.set(0.5);
    this.blobC.blendMode = 'add';
    this.container.addChild(this.blobC);

    this.planet = new Sprite(textures.planet);
    this.planet.anchor.set(0.5);
    this.container.addChild(this.planet);

    this.grid = new TilingSprite({
      texture: textures.grid,
      width: 100,
      height: 100,
    });
    this.grid.tileScale.set(0.5);
    this.grid.alpha = 0.28;
    this.grid.tint = 0x59d7ff;
    this.container.addChild(this.grid);

    for (let i = 0; i < 210; i++) {
      const sparkle = i % 10 === 0;
      const sprite = new Sprite(sparkle ? textures.sparkle : textures.particle);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      const layerRoll = Math.random();
      const layer = layerRoll < 0.6 ? 0 : layerRoll < 0.88 ? 1 : 2;
      const baseScale = sparkle
        ? 0.15 + Math.random() * 0.14
        : layer === 0
          ? 0.025 + Math.random() * 0.03
          : layer === 1
            ? 0.04 + Math.random() * 0.045
            : 0.065 + Math.random() * 0.06;
      const speed =
        layer === 0
          ? 0.002 + Math.random() * 0.003
          : layer === 1
            ? 0.0055 + Math.random() * 0.004
            : 0.01 + Math.random() * 0.006;
      const baseAlpha = sparkle
        ? 0.45 + Math.random() * 0.35
        : layer === 0
          ? 0.2 + Math.random() * 0.3
          : layer === 1
            ? 0.28 + Math.random() * 0.3
            : 0.36 + Math.random() * 0.34;
      const star: StarDef = {
        sprite,
        nx: Math.random(),
        ny: Math.random(),
        speed,
        phase: Math.random() * TAU,
        baseAlpha,
        baseScale,
        slot: sparkle ? Math.floor(Math.random() * 4) : Math.floor(Math.random() * 5),
        sparkle,
      };
      this.stars.push(star);
      this.container.addChild(sprite);
    }

    for (let i = 0; i < 4; i++) {
      const sprite = new Sprite(textures.particle);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.rotation = 0.52;
      const streak: StreakDef = {
        sprite,
        nx: Math.random(),
        ny: Math.random(),
        speed: 0.028 + Math.random() * 0.032,
        phase: Math.random() * TAU,
        alpha: 0.05 + Math.random() * 0.045,
      };
      this.streaks.push(streak);
      this.container.addChild(sprite);
    }

    this.pulse = new Sprite(textures.pulseRing);
    this.pulse.anchor.set(0.5);
    this.pulse.blendMode = 'add';
    this.pulse.alpha = 0;
    this.container.addChild(this.pulse);

    this.sheen = new Sprite(textures.sheen);
    this.sheen.anchor.set(0.5);
    this.sheen.blendMode = 'add';
    this.sheen.rotation = -0.26;
    this.sheen.alpha = 0;
    this.container.addChild(this.sheen);

    this.container.addChild(this.frameG);

    this.vignette = new Sprite(textures.vignette);
    this.vignette.anchor.set(0);
    this.vignette.alpha = 0.86;
    this.container.addChild(this.vignette);

    this.setSector();
  }

  resize(w: number, h: number, insetX = 0, insetY = 0): void {
    this.insetX = insetX;
    this.insetY = insetY;
    this.w = w;
    this.h = h;
    const m = Math.max(w, h);
    this.backdrop.width = w;
    this.backdrop.height = h;
    this.grid.width = w;
    this.grid.height = h;

    if (this.combat) {
      const span = Math.max(w * 0.95, h);
      this.wispA.width = span;
      this.wispA.height = span * 0.6;
      this.wispB.width = span * 1.12;
      this.wispB.height = span * 0.67;
    } else {
      this.wispA.width = Math.max(w * 1.3, m * 1.1);
      this.wispA.height = Math.max(h * 0.64, m * 0.44);
      this.wispB.width = Math.max(w * 1.15, m * 0.95);
      this.wispB.height = Math.max(h * 0.54, m * 0.36);
    }

    this.blobA.width = this.blobA.height = m * 0.68;
    this.blobB.width = this.blobB.height = m * 0.58;
    this.blobC.width = this.blobC.height = m * 0.46;

    this.planet.width = this.planet.height = m * 0.78;
    this.vignette.width = w;
    this.vignette.height = h;

    this.pulse.width = this.pulse.height = m * 0.4;
    this.sheen.width = w * 0.85;
    this.sheen.height = h * 2.1;

    for (const st of this.streaks) {
      const k = Math.max(0.75, Math.min(1.35, m / 1500));
      st.sprite.scale.set((3.1 + (st.phase % 1.7)) * k, 0.24 * k);
    }

    this.drawFrame();
    this.update(0);
  }

  /** A sector selects the combat sky. Omit it to restore the docking grid. */
  setSector(sector?: number): void {
    this.combat = sector !== undefined;
    const color = sector ?? 0x59d7ff;
    this.sectorColor = color;
    this.grid.visible = this.planet.visible = this.pulse.visible = this.sheen.visible = !this.combat;
    this.blobA.visible = this.blobB.visible = this.blobC.visible = !this.combat;
    for (const st of this.streaks) st.sprite.visible = !this.combat;
    this.wispA.texture = this.wispB.texture = this.combat ? this.textures.starCloud : this.textures.nebulaWisp;
    this.vignette.alpha = this.combat ? 0.52 : 0.86;
    const deep = mixHex(color, 0x2c54ff, 0.55);
    const violet = mixHex(color, 0xb06bff, 0.58);
    const warm = mixHex(color, 0xff6f9a, 0.42);
    const cool = mixHex(color, 0x2de2c8, 0.55);

    this.grid.tint = color;
    this.grid.alpha = 0.28;
    this.grid.tilePosition.set(0, 0);

    this.wispA.tint = this.combat ? mixHex(color, deep, 0.5) : deep;
    this.wispA.alpha = this.combat ? 0.33 : 0.3;
    this.wispB.tint = this.combat ? mixHex(color, 0x834dff, 0.76) : violet;
    this.wispB.alpha = this.combat ? 0.3 : 0.18 * 0.82;

    this.blobA.tint = deep;
    this.blobA.alpha = 0.15;
    this.blobB.tint = warm;
    this.blobB.alpha = 0.09;
    this.blobC.tint = cool;
    this.blobC.alpha = 0.11;

    this.planet.tint = mixHex(color, 0x9fe8ff, 0.35);
    this.planet.alpha = 0.56;

    this.pulse.tint = mixHex(color, 0xffffff, 0.28);
    this.sheen.tint = mixHex(color, 0xbfd8ff, 0.3);

    this.starTints = [
      0xffffff,
      mixHex(color, 0xffffff, 0.45),
      mixHex(color, 0xb06bff, 0.45),
      mixHex(color, 0x2de2c8, 0.4),
      0xffd8f2,
    ];
    for (const st of this.stars) {
      st.sprite.tint = this.starTints[st.slot % this.starTints.length];
    }
    const streakTint = mixHex(color, 0xffffff, 0.38);
    for (const st of this.streaks) st.sprite.tint = streakTint;

    if (!this.combat && this.w) this.resize(this.w, this.h);
  }

  private drawFrame(): void {
    const g = this.frameG;
    g.clear();
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;
    const col = this.sectorColor;
    if (this.combat) {
      // Darken the non-playable margins, including the smaller Close Orbit arena.
      const x = this.insetX;
      const y = this.insetY;
      const width = w - 2 * x;
      const height = h - 2 * y;
      if (y > 0) g.rect(0, 0, w, y).rect(0, h - y, w, y);
      if (x > 0) g.rect(0, y, x, height).rect(w - x, y, x, height);
      if (x > 0 || y > 0) g.fill({ color: 0x01030d, alpha: 0.8 });
      g.rect(x + 0.5, y + 0.5, width - 1, height - 1).stroke({ color: col, alpha: 0.26, width: 1 });
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const cx = sx > 0 ? x + 2 : w - x - 2;
          const cy = sy > 0 ? y + 2 : h - y - 2;
          g.moveTo(cx + sx * 34, cy).lineTo(cx, cy).lineTo(cx, cy + sy * 34);
        }
      }
      g.stroke({ width: 2, color: col, alpha: 0.55 });
      return;
    }
    const inset = Math.max(10, Math.min(w, h) * 0.016);
    const len = Math.max(28, Math.min(w, h) * 0.07);
    const corners: Array<[number, number, number, number]> = [
      [inset, inset, 1, 1],
      [w - inset, inset, -1, 1],
      [inset, h - inset, 1, -1],
      [w - inset, h - inset, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      g.moveTo(x, y + sy * len);
      g.lineTo(x, y);
      g.lineTo(x + sx * len, y);
      g.stroke({ width: 2, color: col, alpha: 0.22 });
      g.moveTo(x + sx * 9, y + sy * (len - 13));
      g.lineTo(x + sx * 9, y + sy * 9);
      g.lineTo(x + sx * (len - 13), y + sy * 9);
      g.stroke({ width: 1, color: col, alpha: 0.13 });
    }

    for (const fx of [0.25, 0.5, 0.75]) {
      const x = w * fx;
      const tick = fx === 0.5 ? 10 : 6;
      g.moveTo(x, inset);
      g.lineTo(x, inset + tick);
      g.stroke({ width: 1, color: col, alpha: 0.16 });
      g.moveTo(x, h - inset);
      g.lineTo(x, h - inset - tick);
      g.stroke({ width: 1, color: col, alpha: 0.16 });
    }
    for (const fy of [0.25, 0.5, 0.75]) {
      const y = h * fy;
      const tick = fy === 0.5 ? 10 : 6;
      g.moveTo(inset, y);
      g.lineTo(inset + tick, y);
      g.stroke({ width: 1, color: col, alpha: 0.16 });
      g.moveTo(w - inset, y);
      g.lineTo(w - inset - tick, y);
      g.stroke({ width: 1, color: col, alpha: 0.16 });
    }
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;
    const m = Math.max(w, h);

    if (this.combat) {
      // Keep the center dark. No sweeping highlights, rings or grid motion behind shots.
      this.wispA.position.set(w * (0.16 + 0.012 * Math.sin(t * 0.04)), h * 0.2);
      this.wispB.position.set(w * 0.85, h * (0.81 + 0.014 * Math.cos(t * 0.035)));
      this.wispA.rotation = -0.12;
      this.wispB.rotation = Math.PI + 0.08;
      for (const st of this.stars) {
        st.ny -= st.speed * dt * 0.28;
        if (st.ny < 0) st.ny += 1;
        st.sprite.position.set(st.nx * w, st.ny * h);
        st.sprite.alpha = st.baseAlpha * (0.8 + 0.12 * Math.sin(t * 0.72 + st.phase));
        st.sprite.scale.set(st.baseScale * (st.sparkle ? 0.58 : 1.15));
      }
      return;
    }

    this.grid.tilePosition.x += 8 * dt;
    this.grid.tilePosition.y += 5 * dt;

    this.wispA.position.set(w * 0.2 + Math.sin(t * 0.045 + 0.6) * w * 0.045, h * 0.3 + Math.cos(t * 0.04) * h * 0.045);
    this.wispA.rotation = -0.24 + Math.sin(t * 0.03) * 0.07;
    this.wispB.position.set(w * 0.84 + Math.cos(t * 0.05) * w * 0.045, h * 0.72 + Math.sin(t * 0.046 + 1) * h * 0.05);
    this.wispB.rotation = 0.28 + Math.sin(t * 0.034 + 2) * 0.06;

    this.blobA.position.set(w * 0.14 + Math.sin(t * 0.09) * w * 0.035, h * 0.22 + Math.cos(t * 0.08) * h * 0.035);
    this.blobB.position.set(w * 0.86 + Math.cos(t * 0.07) * w * 0.04, h * 0.8 + Math.sin(t * 0.1) * h * 0.04);
    this.blobC.position.set(w * 0.56 + Math.sin(t * 0.06 + 1) * w * 0.05, h * 0.06 + Math.cos(t * 0.09) * h * 0.03);

    this.planet.position.set(w * 0.9 + Math.sin(t * 0.055) * w * 0.008, h * 0.97 + Math.cos(t * 0.075) * h * 0.015);
    this.planet.rotation = Math.sin(t * 0.04) * 0.012;

    for (const st of this.stars) {
      st.ny -= st.speed * dt;
      st.nx -= st.speed * 0.35 * dt;
      if (st.ny < 0) {
        st.ny += 1;
        st.nx = Math.random();
      }
      if (st.nx < 0) st.nx += 1;
      const twinkle = 0.72 + 0.28 * Math.sin(t * (st.sparkle ? 1.3 : 1.8) + st.phase);
      st.sprite.position.set(st.nx * w, st.ny * h);
      st.sprite.alpha = st.baseAlpha * twinkle;
      const pulse = st.baseScale * (0.86 + 0.24 * Math.sin(t * (st.sparkle ? 1.5 : 2.2) + st.phase));
      st.sprite.scale.set(pulse);
      if (st.sparkle) st.sprite.rotation = Math.sin(t * 0.45 + st.phase) * 0.22;
    }

    for (const st of this.streaks) {
      st.nx -= st.speed * 0.82 * dt;
      st.ny -= st.speed * 0.46 * dt;
      if (st.ny < -0.05) {
        st.ny += 1.1;
        st.nx = 0.2 + Math.random() * 1.0;
      }
      if (st.nx < -0.05) st.nx += 1.2;
      st.sprite.position.set(st.nx * w, st.ny * h);
      st.sprite.alpha = st.alpha * (0.7 + 0.3 * Math.sin(t * 0.55 + st.phase));
    }

    const pulsePeriod = 10;
    const pp = (t % pulsePeriod) / pulsePeriod;
    const pulseSize = m * (0.2 + pp * 1.16);
    this.pulse.width = pulseSize;
    this.pulse.height = pulseSize;
    this.pulse.position.set(w * 0.5, h * 0.5);
    const pulseFade = Math.max(0, 1 - pp);
    this.pulse.alpha = Math.min(1, pp * 9) * pulseFade * pulseFade * 0.11;

    const sheenPeriod = 16;
    const sp = ((t + 5) % sheenPeriod) / sheenPeriod;
    this.sheen.position.set(-w * 0.42 + sp * w * 1.84, h * 0.52);
    this.sheen.alpha = Math.sin(sp * Math.PI) * 0.085;
  }
}
