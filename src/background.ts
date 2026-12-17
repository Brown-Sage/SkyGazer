import { Container, Sprite, TilingSprite } from 'pixi.js';
import type { GameTextures } from './textures';

export class Background {
  readonly container = new Container();
  readonly vignette: Sprite;

  private grid: TilingSprite;
  private blobA: Sprite;
  private blobB: Sprite;
  private blobC: Sprite;
  private stars: Array<{ sprite: Sprite; nx: number; ny: number; speed: number; phase: number; baseAlpha: number; baseScale: number }> = [];
  private time = 0;
  private w = 0;
  private h = 0;

  private readonly textures: GameTextures;

  constructor(textures: GameTextures) {
    this.textures = textures;
    this.grid = new TilingSprite({
      texture: textures.grid,
      width: 100,
      height: 100,
    });
    this.grid.tileScale.set(0.5);
    this.grid.alpha = 0.32;
    this.grid.tint = 0x59d7ff;
    this.container.addChild(this.grid);

    this.blobA = new Sprite(textures.nebula);
    this.blobA.anchor.set(0.5);
    this.blobA.blendMode = 'add';
    this.blobA.tint = 0x1b4fd8;
    this.blobA.alpha = 0.34;
    this.container.addChild(this.blobA);

    this.blobB = new Sprite(textures.nebula);
    this.blobB.anchor.set(0.5);
    this.blobB.blendMode = 'add';
    this.blobB.tint = 0xc21a78;
    this.blobB.alpha = 0.22;
    this.container.addChild(this.blobB);

    this.blobC = new Sprite(textures.nebula);
    this.blobC.anchor.set(0.5);
    this.blobC.blendMode = 'add';
    this.blobC.tint = 0x2de2c8;
    this.blobC.alpha = 0.14;
    this.container.addChild(this.blobC);

    // Subtle drifting starfield for depth.
    const starTints = [0xdff8ff, 0xffffff, 0xbfe9ff, 0xffd8f2, 0xb9c8ff];
    for (let i = 0; i < 70; i++) {
      const sprite = new Sprite(textures.particle);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.tint = starTints[i % starTints.length];
      const baseScale = 0.035 + Math.random() * 0.1;
      sprite.scale.set(baseScale);
      const star = {
        sprite,
        nx: Math.random(),
        ny: Math.random(),
        speed: 0.002 + Math.random() * 0.007,
        phase: Math.random() * Math.PI * 2,
        baseAlpha: 0.18 + Math.random() * 0.42,
        baseScale,
      };
      this.stars.push(star);
      this.container.addChild(sprite);
    }

    this.vignette = new Sprite(textures.vignette);
    this.vignette.anchor.set(0);
  }

  resize(w: number, h: number, _insetX = 0, _insetY = 0): void {
    this.w = w;
    this.h = h;
    this.grid.width = w;
    this.grid.height = h;
    const m = Math.max(w, h);
    this.blobA.width = this.blobA.height = m * 0.9;
    this.blobB.width = this.blobB.height = m * 0.8;
    this.blobC.width = this.blobC.height = m * 0.65;
    this.vignette.width = w;
    this.vignette.height = h;
    this.blobA.position.set(w * 0.22, h * 0.28);
    this.blobB.position.set(w * 0.82, h * 0.74);
    this.blobC.position.set(w * 0.6, h * 0.1);
  }

  /** Re-tint the grid and nebula layers for a sector palette (or hangar). */
  setSector(color = 0x59d7ff, opts: { gridAlpha?: number; nebulaA?: number; nebulaB?: number; speed?: number } = {}): void {
    this.grid.tint = color;
    this.grid.alpha = opts.gridAlpha ?? 0.3;
    const r = (color >> 16) & 0xff;
    const g = (color >> 8) & 0xff;
    const b = color & 0xff;
    this.blobA.tint = (Math.round(r * 0.45) << 16) | (Math.round(g * 0.45) << 8) | Math.round(b * 0.9);
    this.blobB.tint = (Math.round(r * 0.7) << 16) | (Math.round(g * 0.2) << 8) | Math.round(b * 0.6);
    this.blobA.alpha = opts.nebulaA ?? 0.3;
    this.blobB.alpha = opts.nebulaB ?? 0.2;
    this.grid.tilePosition.x = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.grid.tilePosition.x += 14 * dt;
    this.grid.tilePosition.y += 9 * dt;
    const t = this.time;
    const w = this.w;
    const h = this.h;
    this.blobA.position.set(w * 0.22 + Math.sin(t * 0.11) * w * 0.04, h * 0.28 + Math.cos(t * 0.09) * h * 0.04);
    this.blobB.position.set(w * 0.82 + Math.cos(t * 0.08) * w * 0.05, h * 0.74 + Math.sin(t * 0.12) * h * 0.05);
    this.blobC.position.set(w * 0.6 + Math.sin(t * 0.07 + 1) * w * 0.06, h * 0.1 + Math.cos(t * 0.1) * h * 0.03);
    for (const st of this.stars) {
      st.ny -= st.speed * dt;
      if (st.ny < 0) {
        st.ny += 1;
        st.nx = Math.random();
      }
      const twinkle = 0.7 + 0.3 * Math.sin(t * 1.7 + st.phase);
      st.sprite.position.set(st.nx * w, st.ny * h);
      st.sprite.alpha = st.baseAlpha * twinkle;
      const pulse = st.baseScale * (0.85 + 0.25 * Math.sin(t * 2.1 + st.phase));
      st.sprite.scale.set(pulse);
    }
  }
}
