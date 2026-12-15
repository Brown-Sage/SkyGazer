import { Container, Sprite, TilingSprite } from 'pixi.js';
import type { GameTextures } from './textures';

export class Background {
  readonly container = new Container();
  readonly vignette: Sprite;

  private grid: TilingSprite;
  private blobA: Sprite;
  private blobB: Sprite;
  private blobC: Sprite;
  private time = 0;
  private w = 0;
  private h = 0;

  constructor(textures: GameTextures) {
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

    this.vignette = new Sprite(textures.vignette);
    this.vignette.anchor.set(0);
  }

  resize(w: number, h: number): void {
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
  }
}
