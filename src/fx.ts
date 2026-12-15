import { Container, Particle, ParticleContainer, Rectangle, Sprite, Texture } from 'pixi.js';
import { RING_TEX_RADIUS } from './textures';

const MAX_PARTICLES = 1500;
const TEX_SIZE = 32;
const MAX_RINGS = 32;

interface ParticleSlot {
  p: Particle;
  active: boolean;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size0: number;
  size1: number;
  alpha: number;
  drag: number;
  gravity: number;
  spin: number;
}

interface RingSlot {
  sprite: Sprite;
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  r0: number;
  r1: number;
  alpha: number;
  delay: number;
  ease: number;
}

export interface BurstOptions {
  count: number;
  speedMin: number;
  speedMax: number;
  lifeMin: number;
  lifeMax: number;
  sizeMin: number;
  sizeMax: number;
  endScale?: number;
  colors: number[];
  alpha?: number;
  drag?: number;
  gravity?: number;
  angle?: number;
  spread?: number;
  spin?: boolean;
}

export class FX {
  readonly particleContainer: ParticleContainer;
  readonly ringLayer: Container;

  private slots: ParticleSlot[] = [];
  private cursor = 0;

  private rings: RingSlot[] = [];
  private ringCursor = 0;
  private readonly ringTexture: Texture;

  constructor(particleTexture: Texture, ringTexture: Texture, ringContainer: Container) {
    this.ringTexture = ringTexture;
    this.particleContainer = new ParticleContainer({
      texture: particleTexture,
      dynamicProperties: {
        vertex: true,
        position: true,
        rotation: true,
        color: true,
      },
      boundsArea: new Rectangle(-400, -400, 6400, 6400),
    });
    this.particleContainer.blendMode = 'add';

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = new Particle({
        texture: particleTexture,
        x: 0,
        y: 0,
        anchorX: 0.5,
        anchorY: 0.5,
        scaleX: 0,
        scaleY: 0,
        alpha: 0,
        rotation: 0,
        tint: 0xffffff,
      });
      this.particleContainer.addParticle(p);
      this.slots.push({
        p,
        active: false,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size0: 0,
        size1: 0,
        alpha: 1,
        drag: 0,
        gravity: 0,
        spin: 0,
      });
    }

    this.ringLayer = ringContainer;
    for (let i = 0; i < MAX_RINGS; i++) {
      const sprite = new Sprite(ringTexture);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      ringContainer.addChild(sprite);
      this.rings.push({
        sprite,
        active: false,
        x: 0,
        y: 0,
        life: 0,
        maxLife: 1,
        r0: 0,
        r1: 0,
        alpha: 1,
        delay: 0,
        ease: 3,
      });
    }
  }

  private nextSlot(): ParticleSlot {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      if (!s.active) return s;
    }
    // pool exhausted: recycle the next slot
    const s = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    return s;
  }

  emit(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: number,
    size: number,
    life: number,
    opts?: { alpha?: number; drag?: number; gravity?: number; sizeEnd?: number; spin?: number },
  ): void {
    const s = this.nextSlot();
    s.active = true;
    s.vx = vx;
    s.vy = vy;
    s.life = life;
    s.maxLife = life;
    s.size0 = size;
    s.size1 = size * (opts?.sizeEnd ?? 0.1);
    s.alpha = opts?.alpha ?? 1;
    s.drag = opts?.drag ?? 0;
    s.gravity = opts?.gravity ?? 0;
    s.spin = opts?.spin ?? 0;
    const p = s.p;
    p.x = x;
    p.y = y;
    p.rotation = Math.random() * Math.PI * 2;
    p.tint = color;
    p.alpha = s.alpha;
    const sc = size / TEX_SIZE;
    p.scaleX = sc;
    p.scaleY = sc;
  }

  burst(x: number, y: number, o: BurstOptions): void {
    const colors = o.colors;
    const alpha = o.alpha ?? 1;
    const drag = o.drag ?? 2.2;
    const baseAngle = o.angle ?? 0;
    const spread = o.spread ?? Math.PI * 2;
    for (let i = 0; i < o.count; i++) {
      const a =
        spread >= Math.PI * 2
          ? Math.random() * Math.PI * 2
          : baseAngle + (Math.random() - 0.5) * spread;
      const sp = o.speedMin + Math.random() * (o.speedMax - o.speedMin);
      const life = o.lifeMin + Math.random() * (o.lifeMax - o.lifeMin);
      const size = o.sizeMin + Math.random() * (o.sizeMax - o.sizeMin);
      const color = colors[(Math.random() * colors.length) | 0];
      this.emit(x, y, Math.cos(a) * sp, Math.sin(a) * sp, color, size, life, {
        alpha,
        drag,
        gravity: o.gravity ?? 0,
        sizeEnd: o.endScale ?? 0.1,
        spin: o.spin ? (Math.random() - 0.5) * 8 : 0,
      });
    }
  }

  explosion(x: number, y: number, color: number, scale = 1): void {
    const s = Math.min(2.5, Math.max(0.6, scale));
    // bright flash core
    this.emit(x, y, 0, 0, 0xffffff, 60 * s, 0.14, { alpha: 0.95, drag: 0, sizeEnd: 0.4 });
    this.burst(x, y, {
      count: Math.round(16 * s) + 6,
      speedMin: 70 * s,
      speedMax: 430 * s,
      lifeMin: 0.28,
      lifeMax: 0.72,
      sizeMin: 5,
      sizeMax: 17 * s,
      colors: [0xffffff, color, color],
      drag: 2.6,
      endScale: 0.05,
    });
    this.burst(x, y, {
      count: Math.round(8 * s) + 2,
      speedMin: 180 * s,
      speedMax: 560 * s,
      lifeMin: 0.18,
      lifeMax: 0.45,
      sizeMin: 2.5,
      sizeMax: 6.5,
      colors: [0xffffff, 0xfff2cc],
      drag: 1.2,
      endScale: 0.05,
    });
  }

  hitSpark(x: number, y: number, color: number, angle: number): void {
    this.burst(x, y, {
      count: 5,
      speedMin: 70,
      speedMax: 300,
      lifeMin: 0.12,
      lifeMax: 0.3,
      sizeMin: 3,
      sizeMax: 8,
      colors: [0xffffff, color],
      angle,
      spread: 1.9,
      drag: 3,
      endScale: 0.05,
    });
    this.emit(x, y, 0, 0, 0xffffff, 20, 0.09, { alpha: 0.85, drag: 0, sizeEnd: 0.3 });
  }

  thruster(x: number, y: number, angle: number, color: number, speed = 90): void {
    const a = angle + Math.PI + (Math.random() - 0.5) * 0.7;
    const sp = speed * (0.5 + Math.random() * 0.8);
    const c = Math.random() < 0.35 ? 0xffffff : color;
    this.emit(x, y, Math.cos(a) * sp, Math.sin(a) * sp, c, 6 + Math.random() * 5, 0.18 + Math.random() * 0.18, {
      alpha: 0.8,
      drag: 1.6,
      sizeEnd: 0.05,
    });
  }

  drift(x: number, y: number, vx: number, vy: number, color: number, size: number, life: number): void {
    this.emit(x, y, vx, vy, color, size, life, { alpha: 0.5, drag: 0, sizeEnd: 0.2 });
  }

  // ---------------------------------------------------------------------------
  // Shockwave rings
  // ---------------------------------------------------------------------------

  ring(
    x: number,
    y: number,
    r0: number,
    r1: number,
    color: number,
    life = 0.4,
    alpha = 1,
    delay = 0,
    ease = 3,
  ): void {
    let slot: RingSlot | null = null;
    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[this.ringCursor];
      this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
      if (!r.active) {
        slot = r;
        break;
      }
    }
    if (!slot) {
      slot = this.rings[this.ringCursor];
      this.ringCursor = (this.ringCursor + 1) % MAX_RINGS;
    }
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.life = life;
    slot.maxLife = life;
    slot.r0 = r0;
    slot.r1 = r1;
    slot.alpha = alpha;
    slot.delay = delay;
    slot.ease = ease;
    const sp = slot.sprite;
    sp.texture = this.ringTexture;
    sp.tint = color;
    sp.x = x;
    sp.y = y;
    sp.visible = delay <= 0;
    sp.alpha = 0;
    sp.scale.set(r0 / (RING_TEX_RADIUS * 2));
  }

  update(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        s.p.alpha = 0;
        s.p.scaleX = 0;
        s.p.scaleY = 0;
        continue;
      }
      if (s.drag > 0) {
        const k = Math.exp(-s.drag * dt);
        s.vx *= k;
        s.vy *= k;
      }
      if (s.gravity !== 0) s.vy += s.gravity * dt;
      s.p.x += s.vx * dt;
      s.p.y += s.vy * dt;
      if (s.spin !== 0) s.p.rotation += s.spin * dt;
      const t = s.life / s.maxLife;
      const size = s.size1 + (s.size0 - s.size1) * t;
      const scale = size / TEX_SIZE;
      s.p.scaleX = scale;
      s.p.scaleY = scale;
      s.p.alpha = s.alpha * Math.min(1, t * 1.6) * (t > 0.85 ? (1 - t) / 0.15 : 1);
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      if (r.delay > 0) {
        r.delay -= dt;
        if (r.delay > 0) continue;
        r.sprite.visible = true;
      }
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.sprite.visible = false;
        continue;
      }
      const u = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - u, r.ease);
      const radius = r.r0 + (r.r1 - r.r0) * eased;
      const sp = r.sprite;
      sp.x = r.x;
      sp.y = r.y;
      sp.scale.set(radius / (RING_TEX_RADIUS * 2));
      sp.alpha = r.alpha * Math.pow(1 - u, 1.4);
    }
  }

  clearAll(): void {
    for (const s of this.slots) {
      s.active = false;
      s.p.alpha = 0;
      s.p.scaleX = 0;
      s.p.scaleY = 0;
    }
    for (const r of this.rings) {
      r.active = false;
      r.sprite.visible = false;
    }
  }
}
