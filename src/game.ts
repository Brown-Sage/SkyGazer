import { Application, Container, Rectangle, Sprite } from 'pixi.js';
import type { AudioEngine } from './audio';
import { Background } from './background';
import {
  BULLET_SPEED,
  COLORS,
  COMBO_WINDOW,
  DASH_COOLDOWN,
  DASH_SPEED,
  DASH_TIME,
  ENEMY_DEFS,
  FIRE_INTERVAL,
  HIT_IFRAMES,
  MAX_ENEMIES,
  MAX_ENEMY_BULLETS,
  NOVA_MAX,
  PLAYER_MAX_HP,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SHARD_NOVA,
  type Bullet,
  type Enemy,
  type EnemyBullet,
  type EnemyKind,
  type Pickup,
  type SpawnOrder,
} from './defs';
import { FX } from './fx';
import type { Input } from './input';
import type { GameTextures } from './textures';
import type { GameOverResult, HudState, UI } from './ui';

export type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

export interface GameCallbacks {
  onToggleSound: () => void;
}

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const TAU = Math.PI * 2;
const BEST_KEY = 'nv-best';

export class Game {
  state: GameState = 'menu';

  private w = 0;
  private h = 0;

  private readonly textures: GameTextures;
  private readonly bg: Background;
  private readonly fx: FX;
  private readonly world = new Container();
  private readonly pickupLayer = new Container();
  private readonly enemyLayer = new Container();
  private readonly playerLayer = new Container();
  private readonly bulletLayer = new Container();
  private readonly enemyBulletLayer = new Container();
  private readonly ringLayer = new Container();

  // Pools ------------------------------------------------------------------
  private bullets: Bullet[] = [];
  private freeBullets: Bullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private freeEnemyBullets: EnemyBullet[] = [];
  private enemies: Enemy[] = [];
  private freeEnemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private freePickups: Pickup[] = [];

  // Player -----------------------------------------------------------------
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private aim = -Math.PI / 2;
  private hp = PLAYER_MAX_HP;
  private iframes = 0;
  private fireCooldown = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private nova = 0;
  private novaReadyNotified = false;
  private readonly playerSprite: Sprite;
  private readonly playerAura: Sprite;
  private playerAlive = false;
  private thrustAcc = 0;
  private prevRightDown = false;

  // Run state --------------------------------------------------------------
  private score = 0;
  private kills = 0;
  private wave = 0;
  private comboStreak = 0;
  private comboMult = 1;
  private comboTimer = 0;
  private best = 0;
  private boss: Enemy | null = null;
  private spawnQueue: SpawnOrder[] = [];
  private waveActive = false;
  private intermission = 0;
  private hitstop = 0;
  private slowTimer = 0;
  private shake = 0;
  private gameOverTimer = 0;
  private overlayShown = false;
  private lastResult: GameOverResult = { score: 0, wave: 1, kills: 0, best: 0, isNewBest: false };
  private ambientTimer = 0;

  private readonly hudState: HudState = {
    score: 0,
    wave: 1,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    combo: 1,
    comboRatio: 0,
    nova: 0,
    dash: 1,
    bossName: null,
    bossHpRatio: 0,
    bossEnraged: false,
  };

  constructor(
    private readonly app: Application,
    textures: GameTextures,
    private readonly input: Input,
    private readonly audio: AudioEngine,
    private readonly ui: UI,
    private readonly callbacks: GameCallbacks,
  ) {
    this.textures = textures;
    this.best = this.loadBest();

    this.bg = new Background(textures);
    this.fx = new FX(textures.particle, textures.ring, this.ringLayer);

    this.world.addChild(
      this.pickupLayer,
      this.enemyLayer,
      this.playerLayer,
      this.bulletLayer,
      this.enemyBulletLayer,
      this.fx.particleContainer,
      this.ringLayer,
    );

    this.playerAura = new Sprite(textures.ring);
    this.playerAura.anchor.set(0.5);
    this.playerAura.blendMode = 'add';
    this.playerAura.tint = COLORS.cyan;
    this.playerAura.visible = false;

    this.playerSprite = new Sprite(textures.ship);
    this.playerSprite.anchor.set(0.5);
    this.playerSprite.scale.set(0.5);
    this.playerSprite.tint = 0x8df7ff;
    this.playerSprite.visible = false;

    this.playerLayer.addChild(this.playerAura, this.playerSprite);

    app.stage.addChild(this.bg.container, this.world, this.bg.vignette);

    this.resize(app.screen.width, app.screen.height);
    this.ui.showStart(this.best);
  }

  private loadBest(): number {
    try {
      const v = Number(localStorage.getItem(BEST_KEY) ?? '0');
      return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    } catch {
      return 0;
    }
  }

  private saveBest(): void {
    try {
      localStorage.setItem(BEST_KEY, String(this.best));
    } catch {
      /* ignore */
    }
  }

  resize(w: number, h: number): void {
    this.w = Math.max(320, Math.floor(w));
    this.h = Math.max(240, Math.floor(h));
    this.bg.resize(this.w, this.h);
    this.fx.particleContainer.boundsArea = new Rectangle(-200, -200, this.w + 400, this.h + 400);
    if (this.state === 'playing') {
      const m = 20;
      this.px = clamp(this.px, m, this.w - m);
      this.py = clamp(this.py, m, this.h - m);
    }
  }

  // -------------------------------------------------------------------------
  // Main loop
  // -------------------------------------------------------------------------

  frame(deltaMS: number): void {
    const rawDt = Math.min(Math.max(deltaMS, 0), 50) / 1000;
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    if (sw !== this.w || sh !== this.h) this.resize(sw, sh);

    this.bg.update(rawDt);
    this.handleGlobalInput();

    switch (this.state) {
      case 'menu':
        this.updateAmbient(rawDt, 0.075);
        this.fx.update(rawDt);
        break;
      case 'playing': {
        let dt = rawDt;
        if (this.hitstop > 0) {
          this.hitstop -= rawDt;
          dt = rawDt * 0.08;
        } else if (this.slowTimer > 0) {
          this.slowTimer -= rawDt;
          dt = rawDt * 0.42;
        }
        this.updatePlaying(dt, rawDt);
        break;
      }
      case 'gameover': {
        let dt = rawDt;
        if (this.slowTimer > 0) {
          this.slowTimer -= rawDt;
          dt = rawDt * 0.35;
        }
        this.fx.update(dt);
        this.updateShake(rawDt);
        this.gameOverTimer += rawDt;
        if (!this.overlayShown && this.gameOverTimer >= 1.0) {
          this.overlayShown = true;
          this.ui.showGameOver(this.lastResult);
        }
        break;
      }
      case 'paused':
        break;
    }

    if (this.state === 'playing') {
      this.ui.updateReticle(
        this.input.mouse.x,
        this.input.mouse.y,
        true,
        this.input.mouse.down || this.input.isDown('Space'),
      );
    } else {
      this.ui.hideReticle();
    }
    this.input.endFrame();
  }

  private handleGlobalInput(): void {
    const inp = this.input;
    if (inp.wasPressed('KeyM')) this.callbacks.onToggleSound();
    switch (this.state) {
      case 'menu':
        if (inp.wasPressed('Enter', 'NumpadEnter')) this.startRun();
        break;
      case 'playing':
        if (inp.wasPressed('Escape', 'KeyP')) this.pause();
        break;
      case 'paused':
        if (inp.wasPressed('Escape', 'KeyP', 'Enter', 'NumpadEnter')) this.resume();
        break;
      case 'gameover':
        if (this.overlayShown && this.gameOverTimer >= 1.45 && inp.wasPressed('Enter', 'NumpadEnter')) {
          this.startRun();
        }
        break;
    }
  }

  private updatePlaying(dt: number, rawDt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboStreak = 0;
        this.comboMult = 1;
      }
    }
    this.updatePlayer(dt);
    this.processSpawnQueue(dt);
    this.updateEnemies(dt);
    this.separateEnemies();
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updatePickups(dt);
    this.resolveCollisions();
    if (this.state === 'playing') this.updateWaveFlow(dt);
    this.fx.update(dt);
    this.updateShake(rawDt);
    this.updateAmbient(dt, 0.24);
    this.updateHudNow();
  }

  private updateShake(rawDt: number): void {
    if (this.shake > 0.05) {
      this.shake *= Math.exp(-7.5 * rawDt);
      if (this.shake < 0.05) this.shake = 0;
      this.world.position.set((Math.random() * 2 - 1) * this.shake, (Math.random() * 2 - 1) * this.shake);
    } else if (this.shake !== 0) {
      this.shake = 0;
      this.world.position.set(0, 0);
    }
  }

  private updateAmbient(dt: number, interval: number): void {
    this.ambientTimer -= dt;
    let guard = 0;
    while (this.ambientTimer <= 0 && guard++ < 4) {
      this.ambientTimer += interval;
      const palette = [0x2b5fff, COLORS.cyan, COLORS.violet, COLORS.pink];
      const c = palette[(Math.random() * palette.length) | 0];
      this.fx.emit(rand(0, this.w), rand(0, this.h), rand(-18, 18), rand(-34, -6), c, rand(3, 9), rand(2.4, 4.5), {
        alpha: 0.4,
        sizeEnd: 0.25,
      });
    }
  }

  // -------------------------------------------------------------------------
  // State transitions
  // -------------------------------------------------------------------------

  startRun(): void {
    if (this.state === 'playing') return;
    this.audio.unlock();
    this.audio.stopMusic();
    this.audio.startMusic();

    this.clearEntities();
    this.fx.clearAll();
    this.resetRunState();

    this.state = 'playing';
    this.ui.showPlaying();
    this.startWave(1);
    this.updateHudNow();
  }

  private resetRunState(): void {
    this.w = Math.max(320, this.app.screen.width);
    this.h = Math.max(240, this.app.screen.height);
    this.px = this.w / 2;
    this.py = this.h * 0.56;
    this.pvx = 0;
    this.pvy = 0;
    this.aim = -Math.PI / 2;
    this.hp = PLAYER_MAX_HP;
    this.iframes = 1.2;
    this.fireCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.nova = 0;
    this.novaReadyNotified = false;
    this.playerAlive = true;
    this.thrustAcc = 0;
    this.prevRightDown = false;
    this.score = 0;
    this.kills = 0;
    this.wave = 0;
    this.comboStreak = 0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.boss = null;
    this.waveActive = false;
    this.intermission = 0;
    this.hitstop = 0;
    this.slowTimer = 0;
    this.shake = 0;
    this.gameOverTimer = 0;
    this.overlayShown = false;
    this.world.position.set(0, 0);
    this.playerSprite.visible = true;
    this.playerSprite.alpha = 1;
    this.playerSprite.position.set(this.px, this.py);
    this.playerSprite.rotation = this.aim + Math.PI / 2;
    this.playerAura.visible = false;
    this.input.mouse.down = false;
    this.input.mouse.rightDown = false;
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.stopMusic();
    this.input.keys.clear();
    this.input.mouse.down = false;
    this.input.mouse.rightDown = false;
    this.prevRightDown = false;
    this.ui.showPause();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.audio.unlock();
    this.audio.startMusic();
    this.ui.showPlaying();
  }

  // -------------------------------------------------------------------------
  // Pools
  // -------------------------------------------------------------------------

  private clearEntities(): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) this.releaseBulletAt(i);
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) this.releaseEnemyBulletAt(i);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.active = false;
      e.sprite.visible = false;
      this.freeEnemies.push(e);
    }
    this.enemies.length = 0;
    this.boss = null;
    for (let i = this.pickups.length - 1; i >= 0; i--) this.releasePickupAt(i);
    this.spawnQueue.length = 0;
  }

  private acquireBullet(): Bullet {
    let b = this.freeBullets.pop();
    if (!b) {
      const sprite = new Sprite(this.textures.bullet);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.bulletLayer.addChild(sprite);
      b = { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 5, life: 0, dmg: 1, sprite };
    }
    b.active = true;
    b.sprite.visible = true;
    this.bullets.push(b);
    return b;
  }

  private releaseBulletAt(index: number): void {
    const b = this.bullets[index];
    const last = this.bullets.pop()!;
    if (index < this.bullets.length) this.bullets[index] = last;
    b.active = false;
    b.sprite.visible = false;
    this.freeBullets.push(b);
  }

  private acquireEnemyBullet(): EnemyBullet | null {
    if (this.enemyBullets.length >= MAX_ENEMY_BULLETS) return null;
    let b = this.freeEnemyBullets.pop();
    if (!b) {
      const sprite = new Sprite(this.textures.orb);
      sprite.anchor.set(0.5);
      sprite.scale.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.enemyBulletLayer.addChild(sprite);
      b = { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 6, life: 0, dmg: 1, color: COLORS.pink, sprite };
    }
    b.active = true;
    b.sprite.visible = true;
    this.enemyBullets.push(b);
    return b;
  }

  private releaseEnemyBulletAt(index: number): void {
    const b = this.enemyBullets[index];
    const last = this.enemyBullets.pop()!;
    if (index < this.enemyBullets.length) this.enemyBullets[index] = last;
    b.active = false;
    b.sprite.visible = false;
    this.freeEnemyBullets.push(b);
  }

  private acquirePickup(kind: 'shard' | 'health', x: number, y: number, vx = 0, vy = 0): Pickup {
    let p = this.freePickups.pop();
    if (!p) {
      const sprite = new Sprite(this.textures.shard);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.pickupLayer.addChild(sprite);
      p = { active: false, kind, x: 0, y: 0, vx: 0, vy: 0, r: 24, life: 0, t: 0, baseScale: 0.55, spin: 0, sprite };
    }
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.r = kind === 'shard' ? 24 : 28;
    p.life = kind === 'shard' ? 13 : 16;
    p.t = 0;
    p.baseScale = kind === 'shard' ? 0.56 : 0.62;
    p.spin = kind === 'shard' ? rand(-4.5, 4.5) : 0;
    const sp = p.sprite;
    sp.texture = kind === 'shard' ? this.textures.shard : this.textures.health;
    sp.tint = kind === 'shard' ? 0x86f7ff : 0x6dffb0;
    sp.visible = true;
    sp.alpha = 1;
    sp.x = x;
    sp.y = y;
    sp.scale.set(p.baseScale);
    this.pickups.push(p);
    return p;
  }

  private releasePickupAt(index: number): void {
    const p = this.pickups[index];
    const last = this.pickups.pop()!;
    if (index < this.pickups.length) this.pickups[index] = last;
    p.active = false;
    p.sprite.visible = false;
    this.freePickups.push(p);
  }

  // -------------------------------------------------------------------------
  // Player
  // -------------------------------------------------------------------------

  private updatePlayer(dt: number): void {
    const inp = this.input;
    const mv = inp.getMoveVector();

    const adx = inp.mouse.x - this.px;
    const ady = inp.mouse.y - this.py;
    if (adx * adx + ady * ady > 9) this.aim = Math.atan2(ady, adx);

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.iframes > 0) this.iframes -= dt;

    const rightEdge = inp.mouse.rightDown && !this.prevRightDown;
    this.prevRightDown = inp.mouse.rightDown;
    if (
      (inp.wasPressed('ShiftLeft', 'ShiftRight') || rightEdge) &&
      this.dashCooldown <= 0 &&
      this.dashTimer <= 0
    ) {
      let dx = mv.x;
      let dy = mv.y;
      if (dx === 0 && dy === 0) {
        dx = Math.cos(this.aim);
        dy = Math.sin(this.aim);
      }
      const len = Math.hypot(dx, dy) || 1;
      this.dashDirX = dx / len;
      this.dashDirY = dy / len;
      this.dashTimer = DASH_TIME;
      this.dashCooldown = DASH_COOLDOWN;
      this.iframes = Math.max(this.iframes, DASH_TIME + 0.1);
      this.audio.dash();
      this.fx.ring(this.px, this.py, 10, 62, COLORS.cyan, 0.28, 0.85);
      this.fx.burst(this.px, this.py, {
        count: 8,
        speedMin: 60,
        speedMax: 260,
        lifeMin: 0.15,
        lifeMax: 0.35,
        sizeMin: 4,
        sizeMax: 10,
        colors: [0xffffff, COLORS.cyan],
        drag: 3,
        endScale: 0.05,
      });
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pvx = this.dashDirX * DASH_SPEED;
      this.pvy = this.dashDirY * DASH_SPEED;
      for (let i = 0; i < 2; i++) {
        this.fx.emit(
          this.px + rand(-6, 6),
          this.py + rand(-6, 6),
          rand(-30, 30),
          rand(-30, 30),
          i === 0 ? 0xffffff : COLORS.cyan,
          rand(12, 24),
          rand(0.16, 0.3),
          { alpha: 0.7, drag: 2, sizeEnd: 0.05 },
        );
      }
      if (this.dashTimer <= 0) {
        this.pvx = this.dashDirX * PLAYER_SPEED * 0.75;
        this.pvy = this.dashDirY * PLAYER_SPEED * 0.75;
      }
    } else {
      const k = 1 - Math.exp(-13 * dt);
      this.pvx += (mv.x * PLAYER_SPEED - this.pvx) * k;
      this.pvy += (mv.y * PLAYER_SPEED - this.pvy) * k;
    }

    this.px += this.pvx * dt;
    this.py += this.pvy * dt;
    const m = 22;
    if (this.px < m) {
      this.px = m;
      if (this.pvx < 0) this.pvx = 0;
    }
    if (this.px > this.w - m) {
      this.px = this.w - m;
      if (this.pvx > 0) this.pvx = 0;
    }
    if (this.py < m) {
      this.py = m;
      if (this.pvy < 0) this.pvy = 0;
    }
    if (this.py > this.h - m) {
      this.py = this.h - m;
      if (this.pvy > 0) this.pvy = 0;
    }

    if ((inp.mouse.down || inp.isDown('Space')) && this.fireCooldown <= 0) {
      this.fireCooldown = FIRE_INTERVAL;
      this.firePlayerBullet();
    }

    if (inp.wasPressed('KeyE', 'KeyQ')) {
      if (this.nova >= NOVA_MAX) this.triggerNova();
      else this.audio.deny();
    }

    const ship = this.playerSprite;
    ship.position.set(this.px, this.py);
    ship.rotation = this.aim + Math.PI / 2;
    ship.scale.set(0.5);
    const invuln = this.iframes > 0;
    ship.alpha = invuln && this.dashTimer <= 0 ? (Math.sin(this.iframes * 42) > -0.35 ? 1 : 0.35) : 1;

    const aura = this.playerAura;
    if (invuln) {
      aura.visible = true;
      aura.position.set(this.px, this.py);
      const radius = PLAYER_RADIUS + 15 + Math.sin(this.iframes * 18) * 2.5;
      aura.scale.set(radius / 92);
      aura.rotation += dt * 2.2;
      aura.alpha = 0.5;
    } else if (aura.visible) {
      aura.visible = false;
    }

    this.thrustAcc += dt;
    const rate = this.dashTimer > 0 ? 200 : 70;
    const step = 1 / rate;
    let guard = 0;
    while (this.thrustAcc >= step && guard++ < 8) {
      this.thrustAcc -= step;
      const cx = Math.cos(this.aim);
      const cy = Math.sin(this.aim);
      const side = rand(-3.5, 3.5);
      const ox = this.px - cx * 17 - cy * side;
      const oy = this.py - cy * 17 + cx * side;
      this.fx.thruster(ox, oy, this.aim, COLORS.cyan, 110);
    }
  }

  private firePlayerBullet(): void {
    const a = this.aim + (Math.random() - 0.5) * 0.03;
    const mx = this.px + Math.cos(this.aim) * 22;
    const my = this.py + Math.sin(this.aim) * 22;
    const b = this.acquireBullet();
    b.x = mx;
    b.y = my;
    b.vx = Math.cos(a) * BULLET_SPEED + this.pvx * 0.15;
    b.vy = Math.sin(a) * BULLET_SPEED + this.pvy * 0.15;
    b.r = 5;
    b.life = 1.1;
    b.dmg = 1;
    const sp = b.sprite;
    sp.texture = this.textures.bullet;
    sp.tint = 0x9af9ff;
    sp.scale.set(0.5);
    sp.rotation = a + Math.PI / 2;
    sp.x = mx;
    sp.y = my;

    this.audio.shoot();
    this.fx.burst(mx, my, {
      count: 3,
      speedMin: 40,
      speedMax: 180,
      lifeMin: 0.05,
      lifeMax: 0.14,
      sizeMin: 3,
      sizeMax: 8,
      colors: [0xffffff, 0x8cf8ff],
      angle: a,
      spread: 0.7,
      drag: 3,
      endScale: 0.05,
    });
    this.pvx -= Math.cos(this.aim) * 7;
    this.pvy -= Math.sin(this.aim) * 7;
  }

  private triggerNova(): void {
    this.nova = 0;
    this.novaReadyNotified = false;
    this.iframes = Math.max(this.iframes, 0.95);
    this.slowTimer = 0.5;
    this.shake = Math.max(this.shake, 24);
    const R = 390;

    this.fx.ring(this.px, this.py, 24, R, 0x7df6ff, 0.62, 1, 0, 3);
    this.fx.ring(this.px, this.py, 12, R * 0.78, 0xffffff, 0.46, 0.8, 0.06, 3);
    this.fx.ring(this.px, this.py, 8, R * 1.08, 0x4fa8ff, 0.75, 0.45, 0.12, 2.4);
    this.fx.burst(this.px, this.py, {
      count: 70,
      speedMin: 180,
      speedMax: 760,
      lifeMin: 0.3,
      lifeMax: 0.85,
      sizeMin: 4,
      sizeMax: 16,
      colors: [0xffffff, 0x7df6ff, COLORS.cyan, 0x2a7bff],
      drag: 3,
      endScale: 0.05,
    });
    this.ui.flash('nova');
    this.audio.nova();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const rr = R + e.r;
      if (dx * dx + dy * dy <= rr * rr) {
        this.damageEnemy(e, 16, dx, dy, true);
      }
    }
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const dx = b.x - this.px;
      const dy = b.y - this.py;
      const rr = R + 20;
      if (dx * dx + dy * dy <= rr * rr) {
        this.fx.burst(b.x, b.y, {
          count: 2,
          speedMin: 30,
          speedMax: 140,
          lifeMin: 0.15,
          lifeMax: 0.3,
          sizeMin: 4,
          sizeMax: 9,
          colors: [0xffffff, b.color],
          drag: 2.5,
        });
        this.releaseEnemyBulletAt(i);
      }
    }
  }

  // -------------------------------------------------------------------------
  // Pickups
  // -------------------------------------------------------------------------

  private updatePickups(dt: number): void {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.releasePickupAt(i);
        continue;
      }

      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const magnet = p.kind === 'shard' ? 155 : 135;
      const collectR = p.kind === 'shard' ? 24 : 28;

      if (this.playerAlive && dist < magnet) {
        const targetSpeed = p.kind === 'shard' ? 680 : 560;
        const k = Math.min(1, dt * 8);
        p.vx += ((dx / dist) * targetSpeed - p.vx) * k;
        p.vy += ((dy / dist) * targetSpeed - p.vy) * k;
      } else {
        const f = Math.exp(-3.2 * dt);
        p.vx *= f;
        p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const m = 16;
      if (p.x < m) {
        p.x = m;
        p.vx = Math.abs(p.vx) * 0.4;
      }
      if (p.x > this.w - m) {
        p.x = this.w - m;
        p.vx = -Math.abs(p.vx) * 0.4;
      }
      if (p.y < m) {
        p.y = m;
        p.vy = Math.abs(p.vy) * 0.4;
      }
      if (p.y > this.h - m) {
        p.y = this.h - m;
        p.vy = -Math.abs(p.vy) * 0.4;
      }

      if (this.playerAlive && dist < collectR) {
        this.collectPickup(p);
        this.releasePickupAt(i);
        continue;
      }

      const sp = p.sprite;
      sp.x = p.x;
      sp.y = p.y;
      sp.rotation += p.spin * dt;
      const pulse = 1 + Math.sin(p.t * 6.5 + i) * 0.12;
      sp.scale.set(p.baseScale * pulse);
      if (p.life < 3) sp.alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.t * 20));
      else if (sp.alpha !== 1) sp.alpha = 1;
    }
  }

  private collectPickup(p: Pickup): void {
    if (p.kind === 'shard') {
      this.nova = Math.min(NOVA_MAX, this.nova + SHARD_NOVA);
      this.score += 20;
      this.audio.pickup();
      this.fx.burst(p.x, p.y, {
        count: 4,
        speedMin: 30,
        speedMax: 150,
        lifeMin: 0.12,
        lifeMax: 0.3,
        sizeMin: 3,
        sizeMax: 7,
        colors: [0xffffff, 0x86f7ff],
        drag: 2.5,
      });
      if (this.nova >= NOVA_MAX && !this.novaReadyNotified) {
        this.novaReadyNotified = true;
        this.audio.ready();
        this.ui.toast('NOVA READY — PRESS E', 'cyan', 1800);
        this.fx.ring(this.px, this.py, 20, 110, COLORS.cyan, 0.45, 0.7);
      }
    } else {
      const before = this.hp;
      this.hp = Math.min(PLAYER_MAX_HP, this.hp + 1);
      this.audio.heal();
      this.ui.flash('heal');
      this.ui.toast(before < this.hp ? 'HULL REPAIRED +1' : 'HULL ALREADY FULL', 'mint', 1300);
      this.fx.burst(this.px, this.py, {
        count: 18,
        speedMin: 40,
        speedMax: 260,
        lifeMin: 0.3,
        lifeMax: 0.6,
        sizeMin: 4,
        sizeMax: 12,
        colors: [0xffffff, COLORS.mint],
        drag: 2.5,
      });
    }
  }

  private dropPickup(kind: 'shard' | 'health', x: number, y: number, vx = 0, vy = 0): void {
    if (this.pickups.length >= 220) {
      if (kind === 'shard') {
        this.score += 20;
        this.nova = Math.min(NOVA_MAX, this.nova + SHARD_NOVA);
      }
      return;
    }
    this.acquirePickup(kind, x, y, vx, vy);
  }

  // -------------------------------------------------------------------------
  // Spawning
  // -------------------------------------------------------------------------

  private processSpawnQueue(dt: number): void {
    if (this.spawnQueue.length === 0) return;
    const first = this.spawnQueue[0];
    first.delay -= dt;
    if (first.delay <= 0 && this.enemies.length < MAX_ENEMIES) {
      this.spawnQueue.shift();
      if (first.kind === 'boss') this.spawnBoss();
      else this.spawnEnemy(first.kind, first.mini === true);
    }
  }

  private edgeSpawn(margin = 70): { x: number; y: number } {
    const w = this.w;
    const h = this.h;
    const side = (Math.random() * 4) | 0;
    if (side === 0) return { x: rand(w * 0.08, w * 0.92), y: -margin };
    if (side === 1) return { x: w + margin, y: rand(h * 0.08, h * 0.92) };
    if (side === 2) return { x: rand(w * 0.08, w * 0.92), y: h + margin };
    return { x: -margin, y: rand(h * 0.08, h * 0.92) };
  }

  private spawnEnemy(kind: EnemyKind, mini = false, x?: number, y?: number): Enemy | null {
    if (this.enemies.length >= MAX_ENEMIES + 4) return null;
    const def = ENEMY_DEFS[kind];
    let e = this.freeEnemies.pop();
    if (!e) {
      const sprite = new Sprite(this.textures.grunt);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.enemyLayer.addChild(sprite);
      e = {
        active: false,
        kind: 'grunt',
        mini: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 14,
        hp: 1,
        maxHp: 1,
        speed: 100,
        score: 100,
        shards: 1,
        color: COLORS.pink,
        contactDmg: 1,
        sprite,
        baseScale: 0.5,
        flash: 0,
        hitPunch: 0,
        rot: 0,
        rotSpeed: 0,
        phase: 0,
        t: 0,
        fireTimer: 0,
        fireInterval: 1.5,
        charge: 0,
        isBoss: false,
        attackTimer: 0,
        attackIndex: 0,
        spiralTimer: 0,
        spiralAngle: 0,
        summonTimer: 0,
        enraged: false,
        entered: false,
      };
    }
    const pos = x !== undefined && y !== undefined ? { x, y } : this.edgeSpawn(mini ? 44 : 70);
    e.active = true;
    e.kind = kind;
    e.mini = mini;
    e.x = pos.x;
    e.y = pos.y;
    e.vx = 0;
    e.vy = 0;
    const w = this.wave;
    const hpMult = 1 + (w - 1) * 0.07;
    if (kind === 'boss') {
      e.maxHp = 55 + w * 11;
      e.r = 54;
      e.speed = def.speed;
      e.shards = 22;
      e.score = def.score;
      e.baseScale = 0.5 * def.spriteScale;
    } else {
      e.maxHp = Math.max(1, Math.round(def.hp * hpMult * (mini ? 0.5 : 1)));
      e.r = mini ? def.radius * 0.68 : def.radius;
      e.speed = def.speed * (1 + Math.min(0.32, (w - 1) * 0.018)) * (mini ? 1.15 : 1);
      e.shards = mini ? 1 : def.shards;
      e.score = mini ? Math.round(def.score * 0.35) : def.score;
      e.baseScale = 0.5 * def.spriteScale * (mini ? 0.68 : 1);
    }
    e.hp = e.maxHp;
    e.color = def.color;
    e.contactDmg = 1;
    e.flash = 0;
    e.hitPunch = 0;
    e.t = 0;
    e.phase = Math.random() * TAU;
    e.rot = Math.random() * TAU;
    e.rotSpeed = kind === 'tank' ? 0.55 : kind === 'shooter' ? 1.25 : kind === 'boss' ? 0.45 : 0;
    e.fireTimer = rand(0.9, 1.8);
    e.fireInterval = Math.max(0.95, 1.95 - w * 0.035) * rand(0.85, 1.2);
    e.charge = 0;
    e.isBoss = kind === 'boss';
    e.attackTimer = 1.6;
    e.attackIndex = 0;
    e.spiralTimer = 0;
    e.spiralAngle = 0;
    e.summonTimer = 6.5;
    e.enraged = false;
    e.entered = false;

    const sp = e.sprite;
    sp.texture = this.textures[def.tex];
    sp.tint = e.color;
    sp.scale.set(e.baseScale);
    sp.rotation = e.rot;
    sp.alpha = 1;
    sp.visible = true;
    sp.x = e.x;
    sp.y = e.y;
    this.enemies.push(e);

    if (kind !== 'boss' && x === undefined) {
      const cx = clamp(e.x, 14, this.w - 14);
      const cy = clamp(e.y, 14, this.h - 14);
      this.fx.ring(cx, cy, 8, mini ? 30 : 50, e.color, 0.4, 0.7);
      this.fx.burst(cx, cy, {
        count: 5,
        speedMin: 30,
        speedMax: 150,
        lifeMin: 0.16,
        lifeMax: 0.36,
        sizeMin: 3,
        sizeMax: 9,
        colors: [0xffffff, e.color],
        drag: 2.4,
      });
    }
    if (kind === 'boss') this.boss = e;
    return e;
  }

  private spawnBoss(): void {
    const w = this.w;
    const h = this.h;
    const candidates = [
      { x: w / 2, y: -120 },
      { x: w / 2, y: h + 120 },
      { x: -120, y: h / 2 },
      { x: w + 120, y: h / 2 },
    ];
    let best = candidates[0];
    let bestD = -1;
    for (const c of candidates) {
      const dx = c.x - this.px;
      const dy = c.y - this.py;
      const d = dx * dx + dy * dy;
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    const e = this.spawnEnemy('boss', false, best.x, best.y);
    if (e) {
      this.audio.waveStart(true);
      const cx = clamp(best.x, 40, w - 40);
      const cy = clamp(best.y, 40, h - 40);
      this.fx.ring(cx, cy, 30, 260, COLORS.orange, 0.85, 0.9);
      this.fx.ring(cx, cy, 10, 160, 0xffffff, 0.55, 0.6, 0.1);
      this.shake = Math.max(this.shake, 10);
    }
  }

  // -------------------------------------------------------------------------
  // Enemy AI
  // -------------------------------------------------------------------------

  private updateEnemies(dt: number): void {
    const px = this.px;
    const py = this.py;
    const w = this.w;
    const h = this.h;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.hitPunch > 0) e.hitPunch = Math.max(0, e.hitPunch - dt * 7);

      const dx = px - e.x;
      const dy = py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;

      switch (e.kind) {
        case 'grunt': {
          const wob = Math.sin(e.t * 4.2 + e.phase) * 0.32;
          const tx = (nx - ny * wob) * e.speed;
          const ty = (ny + nx * wob) * e.speed;
          const k = Math.min(1, dt * 5.5);
          e.vx += (tx - e.vx) * k;
          e.vy += (ty - e.vy) * k;
          e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
          break;
        }
        case 'darter': {
          const weave = Math.sin(e.t * 7.5 + e.phase) * 0.85;
          let ax = nx - ny * weave;
          let ay = ny + nx * weave;
          const len = Math.hypot(ax, ay) || 1;
          ax /= len;
          ay /= len;
          const k = Math.min(1, dt * 6.5);
          e.vx += (ax * e.speed - e.vx) * k;
          e.vy += (ay * e.speed - e.vy) * k;
          e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
          break;
        }
        case 'shooter': {
          const desired = 300;
          let radial = 0;
          if (dist > desired + 55) radial = 1;
          else if (dist < desired - 55) radial = -1;
          const strafe = Math.sin(e.phase) >= 0 ? 1 : -1;
          let ax = nx * radial - ny * strafe * 0.8;
          let ay = ny * radial + nx * strafe * 0.8;
          const len = Math.hypot(ax, ay) || 1;
          ax /= len;
          ay /= len;
          const k = Math.min(1, dt * 3.5);
          e.vx += (ax * e.speed - e.vx) * k;
          e.vy += (ay * e.speed - e.vy) * k;
          e.rot += e.rotSpeed * dt;

          if (e.charge > 0) {
            e.charge -= dt;
            if (e.charge <= 0) {
              e.fireTimer = e.fireInterval;
              this.fireAimedAtPlayer(e.x, e.y, 300, 0xd39bff, 0.15);
              this.fx.ring(e.x, e.y, 6, 34, 0xd39bff, 0.22, 0.8);
              this.audio.enemyShoot();
            }
          } else {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0) e.charge = 0.32;
          }
          break;
        }
        case 'tank': {
          const k = Math.min(1, dt * 2.2);
          e.vx += (nx * e.speed - e.vx) * k;
          e.vy += (ny * e.speed - e.vy) * k;
          e.rot += e.rotSpeed * dt;
          break;
        }
        case 'boss': {
          this.updateBoss(e, dt, nx, ny);
          break;
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.kind === 'shooter' || e.kind === 'boss') {
        if (!e.entered) {
          if (e.x > e.r && e.x < w - e.r && e.y > e.r && e.y < h - e.r) e.entered = true;
        } else {
          e.x = clamp(e.x, e.r + 6, w - e.r - 6);
          e.y = clamp(e.y, e.r + 6, h - e.r - 6);
        }
      } else {
        e.x = clamp(e.x, -120, w + 120);
        e.y = clamp(e.y, -120, h + 120);
      }

      const sp = e.sprite;
      sp.x = e.x;
      sp.y = e.y;
      sp.rotation = e.rot;
      sp.scale.set(e.baseScale * (1 + e.hitPunch * 0.2));
      if (e.charge > 0) sp.tint = 0xfff3d6;
      else if (e.flash > 0) sp.tint = 0xffffff;
      else if (e.isBoss && e.enraged) sp.tint = 0xffa26b;
      else sp.tint = e.color;
    }
  }

  private updateBoss(e: Enemy, dt: number, nx: number, ny: number): void {
    const ratio = e.hp / e.maxHp;
    if (!e.enraged && ratio <= 0.5) {
      e.enraged = true;
      e.attackTimer = Math.min(e.attackTimer, 1.2);
      e.summonTimer = Math.min(e.summonTimer, 1.5);
      this.fx.ring(e.x, e.y, 30, 360, COLORS.orange, 0.6, 1);
      this.fx.ring(e.x, e.y, 10, 240, 0xff3d3d, 0.5, 0.7, 0.08);
      this.shake = Math.max(this.shake, 12);
      this.audio.hurt();
      this.ui.toast('WARDEN ENRAGED', 'pink', 1500);
    }

    // Boss hustles in from off-screen before settling into its normal chase speed.
    const speed = e.speed * (e.enraged ? 1.45 : 1) * (e.entered ? 1 : 3.6);
    const k = Math.min(1, dt * 1.9);
    e.vx += (nx * speed - e.vx) * k;
    e.vy += (ny * speed - e.vy) * k;
    e.rot += dt * (e.enraged ? 1.05 : 0.5);

    // Hold fire until the WARDEN is actually on screen.
    if (!e.entered) return;

    e.attackTimer -= dt * (e.enraged ? 1.35 : 1);
    if (e.attackTimer <= 0) {
      e.attackTimer = 2.55;
      if (e.attackIndex === 0) {
        const count = e.enraged ? 16 : 12;
        const offset = Math.random() * TAU;
        const speedB = e.enraged ? 215 : 195;
        for (let i = 0; i < count; i++) {
          this.fireEnemyBulletAngle(e.x, e.y, offset + (i / count) * TAU, speedB, 0xffa04d, 6.5, 5.5);
        }
        this.fx.ring(e.x, e.y, 30, 130, 0xffa04d, 0.35, 0.6);
      } else {
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        const fan = e.enraged ? 5 : 3;
        const spread = 0.22;
        for (let i = 0; i < fan; i++) {
          const a = base + (i - (fan - 1) / 2) * spread;
          this.fireEnemyBulletAngle(e.x, e.y, a, 290, 0xff7a4d, 6.5, 5);
        }
        this.fx.ring(e.x, e.y, 24, 90, 0xff7a4d, 0.28, 0.6);
      }
      this.audio.enemyShoot();
      e.attackIndex = (e.attackIndex + 1) % 2;
    }

    if (e.enraged) {
      e.spiralTimer -= dt;
      if (e.spiralTimer <= 0) {
        e.spiralTimer = 0.115;
        this.fireEnemyBulletAngle(e.x, e.y, e.spiralAngle, 205, 0xffb84d, 5.5, 5);
        this.fireEnemyBulletAngle(e.x, e.y, e.spiralAngle + Math.PI, 205, 0xffb84d, 5.5, 5);
        e.spiralAngle += 0.37;
      }
    }

    e.summonTimer -= dt;
    if (e.summonTimer <= 0) {
      e.summonTimer = e.enraged ? 5.2 : 7.2;
      const count = Math.min(e.enraged ? 4 : 3, Math.max(0, MAX_ENEMIES - this.enemies.length - 1));
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * TAU + Math.random() * 0.8;
        const ox = e.x + Math.cos(ang) * (e.r + 46);
        const oy = e.y + Math.sin(ang) * (e.r + 46);
        const kind: EnemyKind = i % 2 === 0 ? 'darter' : 'grunt';
        const add = this.spawnEnemy(kind, false, clamp(ox, 30, this.w - 30), clamp(oy, 30, this.h - 30));
        if (add) {
          add.vx = Math.cos(ang) * 120;
          add.vy = Math.sin(ang) * 120;
        }
      }
      this.fx.ring(e.x, e.y, 40, 200, COLORS.orange, 0.45, 0.5);
    }
  }

  private separateEnemies(): void {
    const arr = this.enemies;
    const n = arr.length;
    for (let i = 0; i < n; i++) {
      const a = arr[i];
      if (!a.active) continue;
      for (let j = i + 1; j < n; j++) {
        const b = arr[j];
        if (!b.active) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const overlap = (min - d) * 0.28;
        const ux = dx / d;
        const uy = dy / d;
        if (a.isBoss) {
          b.x += ux * overlap * 1.6;
          b.y += uy * overlap * 1.6;
        } else if (b.isBoss) {
          a.x -= ux * overlap * 1.6;
          a.y -= uy * overlap * 1.6;
        } else {
          a.x -= ux * overlap;
          a.y -= uy * overlap;
          b.x += ux * overlap;
          b.y += uy * overlap;
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // Projectiles & combat
  // -------------------------------------------------------------------------

  private fireEnemyBulletAngle(
    x: number,
    y: number,
    angle: number,
    speed: number,
    color: number,
    r = 6.5,
    life = 5.5,
  ): void {
    const b = this.acquireEnemyBullet();
    if (!b) return;
    b.x = x;
    b.y = y;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.r = r;
    b.life = life;
    b.dmg = 1;
    b.color = color;
    const sp = b.sprite;
    sp.texture = this.textures.orb;
    sp.tint = color;
    sp.scale.set(0.52);
    sp.x = x;
    sp.y = y;
  }

  private fireAimedAtPlayer(x: number, y: number, speed: number, color: number, lead = 0): void {
    const tx = this.px + this.pvx * lead;
    const ty = this.py + this.pvy * lead;
    const a = Math.atan2(ty - y, tx - x) + (Math.random() - 0.5) * 0.04;
    this.fireEnemyBulletAngle(x, y, a, speed, color, 6.5, 5.5);
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -30 || b.x > this.w + 30 || b.y < -30 || b.y > this.h + 30) {
        this.releaseBulletAt(i);
        continue;
      }
      b.sprite.x = b.x;
      b.sprite.y = b.y;
    }
  }

  private updateEnemyBullets(dt: number): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -40 || b.x > this.w + 40 || b.y < -40 || b.y > this.h + 40) {
        this.releaseEnemyBulletAt(i);
        continue;
      }
      b.sprite.x = b.x;
      b.sprite.y = b.y;
    }
  }

  private resolveCollisions(): void {
    // Player bullets vs enemies
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      let hit = false;
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const rr = e.r + b.r;
        if (dx * dx + dy * dy <= rr * rr) {
          const ang = Math.atan2(b.vy, b.vx);
          this.fx.hitSpark(b.x, b.y, e.color, ang + Math.PI);
          const dmg = b.dmg;
          this.releaseBulletAt(bi);
          this.damageEnemy(e, dmg, dx, dy, false);
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }

    if (!this.playerAlive) return;
    const hitR = 9;

    // Enemy bullets vs player
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const dx = b.x - this.px;
      const dy = b.y - this.py;
      const rr = b.r + hitR;
      if (dx * dx + dy * dy <= rr * rr) {
        const color = b.color;
        const bx = b.x;
        const by = b.y;
        this.releaseEnemyBulletAt(i);
        this.fx.burst(this.px, this.py, {
          count: 5,
          speedMin: 40,
          speedMax: 200,
          lifeMin: 0.12,
          lifeMax: 0.3,
          sizeMin: 3,
          sizeMax: 8,
          colors: [0xffffff, color],
          drag: 3,
        });
        this.hurtPlayer(bx, by, 1);
        if (!this.playerAlive) return;
      }
    }

    // Enemies vs player
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const rr = e.r + hitR;
      if (dx * dx + dy * dy <= rr * rr) {
        this.hurtPlayer(e.x, e.y, e.contactDmg);
        if (!this.playerAlive) return;
      }
    }
  }

  private damageEnemy(e: Enemy, dmg: number, dx: number, dy: number, silent: boolean): void {
    if (!e.active || e.hp <= 0) return;
    e.hp -= dmg;
    e.flash = 0.09;
    e.hitPunch = 1;
    const d = Math.hypot(dx, dy) || 1;
    if (!e.isBoss) {
      const kb = e.kind === 'tank' ? 0.6 : 2.5;
      e.x += (dx / d) * kb;
      e.y += (dy / d) * kb;
    }
    if (e.hp <= 0) {
      this.killEnemy(e);
    } else if (!silent) {
      this.audio.hit();
    }
  }

  private killEnemy(e: Enemy): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    const last = this.enemies.pop()!;
    if (idx < this.enemies.length) this.enemies[idx] = last;

    const ex = e.x;
    const ey = e.y;
    const ecolor = e.color;
    const er = e.r;
    const kind = e.kind;
    const mini = e.mini;
    const score = e.score;
    const shards = e.shards;

    e.active = false;
    e.sprite.visible = false;
    this.freeEnemies.push(e);

    // Combo & score
    this.comboTimer = COMBO_WINDOW;
    this.comboStreak++;
    this.comboMult = 1 + Math.min(9, Math.floor(this.comboStreak / 3));
    this.score += score * this.comboMult;
    this.kills++;

    const isBoss = kind === 'boss';
    const isTank = kind === 'tank';
    const scale = isBoss ? 2.6 : isTank ? 1.5 : kind === 'shooter' ? 1.0 : mini ? 0.62 : 0.85;
    this.fx.explosion(ex, ey, ecolor, scale);
    this.fx.ring(ex, ey, er * 0.5, er * (isBoss ? 6 : 3.4), ecolor, isBoss ? 0.8 : 0.38, isBoss ? 1 : 0.7);
    this.shake = Math.max(this.shake, isBoss ? 28 : isTank ? 5 : 1.5);
    if (isTank) this.hitstop = Math.max(this.hitstop, 0.025);
    this.audio.explode(scale);

    // Drops
    const spreadSpeed = isBoss ? 320 : 150;
    for (let i = 0; i < shards; i++) {
      const a = Math.random() * TAU;
      const sp = rand(spreadSpeed * 0.35, spreadSpeed);
      this.dropPickup('shard', ex + rand(-6, 6), ey + rand(-6, 6), Math.cos(a) * sp, Math.sin(a) * sp);
    }
    let healthChance: number;
    if (isBoss) healthChance = 1;
    else if (isTank) healthChance = 0.16;
    else if (kind === 'shooter') healthChance = 0.08;
    else healthChance = 0.015;
    if (this.hp < PLAYER_MAX_HP && Math.random() < healthChance) {
      this.dropPickup('health', ex, ey, rand(-40, 40), rand(-40, 40));
    }

    if (isBoss) {
      this.boss = null;
      this.hitstop = Math.max(this.hitstop, 0.1);
      this.slowTimer = 0.9;
      this.ui.toast('WARDEN DESTROYED', 'mint', 2000);
      this.ui.flash('nova');
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        this.fx.burst(b.x, b.y, {
          count: 2,
          speedMin: 20,
          speedMax: 120,
          lifeMin: 0.2,
          lifeMax: 0.5,
          sizeMin: 4,
          sizeMax: 10,
          colors: [0xffffff, b.color],
          drag: 2.5,
        });
        this.releaseEnemyBulletAt(i);
      }
      this.fx.ring(ex, ey, 40, 620, 0xffd08a, 0.9, 1, 0, 2.5);
      this.fx.ring(ex, ey, 20, 480, COLORS.orange, 0.8, 0.8, 0.1, 2.5);
      this.fx.burst(ex, ey, {
        count: 60,
        speedMin: 150,
        speedMax: 700,
        lifeMin: 0.4,
        lifeMax: 1.0,
        sizeMin: 5,
        sizeMax: 18,
        colors: [0xffffff, COLORS.orange, 0xffd08a],
        drag: 2.4,
        endScale: 0.04,
      });
    } else if (isTank) {
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * TAU;
        const m = this.spawnEnemy('grunt', true, ex + Math.cos(ang) * 16, ey + Math.sin(ang) * 16);
        if (m) {
          m.vx = Math.cos(ang) * 190;
          m.vy = Math.sin(ang) * 190;
        }
      }
    }
  }

  private hurtPlayer(sourceX: number, sourceY: number, dmg: number): void {
    if (!this.playerAlive) return;
    if (this.iframes > 0) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.iframes = HIT_IFRAMES;

    const ang = Math.atan2(this.py - sourceY, this.px - sourceX);
    this.pvx += Math.cos(ang) * 330;
    this.pvy += Math.sin(ang) * 330;
    this.shake = Math.max(this.shake, 13);
    this.hitstop = Math.max(this.hitstop, 0.045);
    this.comboStreak = 0;
    this.comboMult = 1;
    this.comboTimer = 0;

    this.fx.explosion(this.px, this.py, COLORS.pink, 0.75);
    this.fx.ring(this.px, this.py, 12, 78, COLORS.pink, 0.34, 0.9);
    this.audio.hurt();
    this.ui.flash('hurt');

    if (this.hp <= 0) {
      this.die();
    } else if (this.hp === 1) {
      this.ui.toast('HULL CRITICAL', 'pink', 1300);
    }
  }

  private die(): void {
    this.playerAlive = false;
    this.playerSprite.visible = false;
    this.playerAura.visible = false;
    this.state = 'gameover';
    this.gameOverTimer = 0;
    this.overlayShown = false;
    this.slowTimer = 1.25;
    this.hitstop = 0.08;
    this.shake = Math.max(this.shake, 30);

    this.fx.explosion(this.px, this.py, COLORS.cyan, 2.2);
    this.fx.explosion(this.px, this.py, COLORS.pink, 1.3);
    this.fx.ring(this.px, this.py, 20, 520, COLORS.cyan, 0.9, 1, 0, 2.5);
    this.fx.ring(this.px, this.py, 10, 340, 0xffffff, 0.6, 0.8, 0.08, 2.5);
    this.fx.burst(this.px, this.py, {
      count: 80,
      speedMin: 120,
      speedMax: 720,
      lifeMin: 0.4,
      lifeMax: 1.1,
      sizeMin: 4,
      sizeMax: 18,
      colors: [0xffffff, COLORS.cyan, 0x2a7bff, COLORS.pink],
      drag: 2.2,
      endScale: 0.04,
    });

    for (let i = this.enemyBullets.length - 1; i >= 0; i--) this.releaseEnemyBulletAt(i);

    this.audio.stopMusic();
    this.audio.gameOver();

    const isNewBest = this.score > this.best;
    if (isNewBest) {
      this.best = this.score;
      this.saveBest();
    }
    this.ui.setBest(this.best);
    this.lastResult = {
      score: this.score,
      wave: Math.max(1, this.wave),
      kills: this.kills,
      best: this.best,
      isNewBest,
    };
    this.updateHudNow();
  }

  // -------------------------------------------------------------------------
  // Waves & HUD
  // -------------------------------------------------------------------------

  private startWave(n: number): void {
    this.wave = n;
    this.waveActive = true;
    this.spawnQueue = this.buildWave(n);
    const isBoss = n % 5 === 0;
    if (isBoss) {
      this.ui.showBanner('WARDEN', `WAVE ${n} // BOSS INCOMING`, 'boss');
    } else {
      const subs = ['INCOMING', 'HOSTILES DETECTED', 'HOLD THE LINE', 'ADAPT OR DIE', 'PRESSURE RISING', 'NO MERCY'];
      const sub = n === 1 ? 'INCOMING' : subs[(n + 1) % subs.length];
      this.ui.showBanner(`WAVE ${n}`, sub, 'normal');
      this.audio.waveStart(false);
    }
  }

  private buildWave(wave: number): SpawnOrder[] {
    const q: SpawnOrder[] = [];

    if (wave % 5 === 0) {
      let gap = 1.4;
      q.push({ kind: 'boss', delay: gap });
      gap = 0.5;
      const escorts = 3 + Math.floor(wave / 5) * 2;
      for (let i = 0; i < escorts; i++) {
        q.push({ kind: i % 2 === 0 ? 'darter' : 'grunt', delay: gap });
        gap = 0.42;
      }
      return q;
    }

    const allKinds: Array<{ kind: EnemyKind; cost: number; weight: number }> = [
      { kind: 'grunt', cost: 1, weight: 4 },
      { kind: 'darter', cost: 1.5, weight: wave >= 2 ? 2.6 : 0 },
      { kind: 'shooter', cost: 2.5, weight: wave >= 3 ? 1.9 : 0 },
      { kind: 'tank', cost: 4.5, weight: wave >= 4 ? 1.2 : 0 },
    ];
    const available = allKinds.filter((k) => k.weight > 0);

    let budget = 7 + wave * 3.4;
    let gap = wave === 1 ? 1.15 : 0.85;
    const baseInterval = Math.max(0.3, 0.78 - wave * 0.02);
    let tanks = 0;
    const maxTanks = Math.max(1, Math.floor(wave / 4));

    while (budget >= 1 && q.length < 85) {
      const affordable = available.filter(
        (k) => k.cost <= budget && !(k.kind === 'tank' && tanks >= maxTanks),
      );
      if (affordable.length === 0) break;
      let totalW = 0;
      for (const k of affordable) totalW += k.weight;
      let r = Math.random() * totalW;
      let pick = affordable[0];
      for (const k of affordable) {
        r -= k.weight;
        if (r <= 0) {
          pick = k;
          break;
        }
      }

      let cluster = 1;
      if (pick.kind === 'grunt') cluster = 2 + ((Math.random() * 3) | 0);
      else if (pick.kind === 'darter') cluster = 1 + ((Math.random() * 3) | 0);
      const maxByBudget = Math.max(1, Math.floor(budget / pick.cost));
      cluster = Math.min(cluster, maxByBudget, 85 - q.length);

      for (let i = 0; i < cluster; i++) {
        q.push({ kind: pick.kind, delay: i === 0 ? gap : 0.18 });
        budget -= pick.cost;
      }
      if (pick.kind === 'tank') tanks++;
      gap = baseInterval + rand(0.12, 0.45);
    }
    return q;
  }

  private updateWaveFlow(dt: number): void {
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      const isBossWave = this.wave % 5 === 0;
      const bonus = 250 * this.wave * (isBossWave ? 2 : 1);
      this.score += bonus;
      this.audio.waveClear();
      this.ui.toast(`WAVE ${this.wave} CLEARED  +${bonus}`, 'mint', 1800);
      this.fx.ring(this.px, this.py, 30, 300, COLORS.mint, 0.8, 0.5, 0, 2.5);
      this.intermission = 2.4;
    }
    if (!this.waveActive) {
      this.intermission -= dt;
      if (this.intermission <= 0) this.startWave(this.wave + 1);
    }
  }

  private updateHudNow(): void {
    const h = this.hudState;
    h.score = this.score;
    h.wave = Math.max(1, this.wave);
    h.hp = Math.max(0, this.hp);
    h.maxHp = PLAYER_MAX_HP;
    h.combo = this.comboMult;
    h.comboRatio = this.comboMult > 1 ? clamp(this.comboTimer / COMBO_WINDOW, 0, 1) : 0;
    h.nova = this.nova;
    h.dash = this.dashCooldown <= 0 ? 1 : clamp(1 - this.dashCooldown / DASH_COOLDOWN, 0, 1);
    const b = this.boss;
    if (b && b.active) {
      h.bossName = `WARDEN — WAVE ${this.wave}`;
      h.bossHpRatio = clamp(b.hp / b.maxHp, 0, 1);
      h.bossEnraged = b.enraged;
    } else {
      h.bossName = null;
      h.bossHpRatio = 0;
      h.bossEnraged = false;
    }
    this.ui.updateHud(h);
  }
}
