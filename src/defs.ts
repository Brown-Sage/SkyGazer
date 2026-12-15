import type { Sprite } from 'pixi.js';

export type EnemyKind = 'grunt' | 'darter' | 'shooter' | 'tank' | 'boss';
export type EnemyTex = 'grunt' | 'darter' | 'shooter' | 'tank' | 'boss';

export interface EnemyDef {
  hp: number;
  speed: number;
  radius: number;
  score: number;
  shards: number;
  color: number;
  tex: EnemyTex;
  spriteScale: number;
}

export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  grunt: { hp: 2, speed: 150, radius: 14, score: 100, shards: 1, color: 0xff3b7d, tex: 'grunt', spriteScale: 1 },
  darter: { hp: 1, speed: 272, radius: 12, score: 150, shards: 1, color: 0xffb02e, tex: 'darter', spriteScale: 1 },
  shooter: { hp: 3, speed: 104, radius: 16, score: 250, shards: 2, color: 0xb266ff, tex: 'shooter', spriteScale: 1 },
  tank: { hp: 12, speed: 56, radius: 27, score: 450, shards: 4, color: 0x2ee6a6, tex: 'tank', spriteScale: 1 },
  boss: { hp: 90, speed: 46, radius: 54, score: 5000, shards: 22, color: 0xff6a3d, tex: 'boss', spriteScale: 0.85 },
};

export const PLAYER_MAX_HP = 5;
export const PLAYER_RADIUS = 12;
export const PLAYER_SPEED = 430;
export const FIRE_INTERVAL = 0.105;
export const BULLET_SPEED = 980;
export const DASH_TIME = 0.14;
export const DASH_SPEED = 1500;
export const DASH_COOLDOWN = 1.05;
export const HIT_IFRAMES = 1.15;
export const COMBO_WINDOW = 3.0;
export const NOVA_MAX = 100;
export const SHARD_NOVA = 3;
export const MAX_ENEMIES = 65;
export const MAX_ENEMY_BULLETS = 300;

export const COLORS = {
  cyan: 0x5df2ff,
  pink: 0xff3d8b,
  violet: 0xb06bff,
  amber: 0xffc14d,
  mint: 0x39f5b3,
  orange: 0xff6a3d,
  white: 0xffffff,
};

export interface Bullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  dmg: number;
  sprite: Sprite;
}

export interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  dmg: number;
  color: number;
  sprite: Sprite;
}

export interface Enemy {
  active: boolean;
  kind: EnemyKind;
  mini: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  speed: number;
  score: number;
  shards: number;
  color: number;
  contactDmg: number;
  sprite: Sprite;
  baseScale: number;
  flash: number;
  hitPunch: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  t: number;
  fireTimer: number;
  fireInterval: number;
  charge: number;
  isBoss: boolean;
  attackTimer: number;
  attackIndex: number;
  spiralTimer: number;
  spiralAngle: number;
  summonTimer: number;
  enraged: boolean;
  entered: boolean;
}

export interface Pickup {
  active: boolean;
  kind: 'shard' | 'health';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  t: number;
  baseScale: number;
  spin: number;
  sprite: Sprite;
}

export interface SpawnOrder {
  kind: EnemyKind;
  delay: number;
  mini?: boolean;
}
