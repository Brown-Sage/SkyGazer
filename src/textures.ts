import { Texture } from 'pixi.js';
import type { ShipId } from './content/ships';

export const RING_TEX_RADIUS = 46;

export interface GameTextures {
  particle: Texture;
  nebula: Texture;
  ring: Texture;
  orb: Texture;
  bullet: Texture;
  ship: Texture;
  ships: Record<ShipId, Texture>;
  grunt: Texture;
  darter: Texture;
  shooter: Texture;
  tank: Texture;
  boss: Texture;
  raider: Texture;
  mirror: Texture;
  leech: Texture;
  echo: Texture;
  dummy: Texture;
  prism: Texture;
  crucible: Texture;
  binary: Texture;
  choir: Texture;
  core: Texture;
  shard: Texture;
  health: Texture;
  grid: Texture;
  vignette: Texture;
  backdrop: Texture;
  nebulaWisp: Texture;
  starCloud: Texture;
  sparkle: Texture;
  planet: Texture;
  pulseRing: Texture;
  sheen: Texture;
}

const SS = 2; // supersampling factor for canvas-drawn textures

type Pt = [number, number];

function canvasTexture(
  worldSize: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  ss = SS,
): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = worldSize * ss;
  canvas.height = worldSize * ss;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ss, ss);
  ctx.translate(worldSize / 2, worldSize / 2);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  return Texture.from(canvas);
}

function polyPath(ctx: CanvasRenderingContext2D, pts: Pt[], close = true): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  if (close) ctx.closePath();
}

function ngon(sides: number, radius: number, rotation = 0): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    pts.push([Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

function glowFill(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  blur: number,
  alpha = 1,
  passes = 2,
): void {
  polyPath(ctx, pts);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  for (let i = 0; i < passes; i++) {
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = blur;
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
  ctx.shadowBlur = 0;
  ctx.fill();
  ctx.restore();
}

function carveStroke(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  width: number,
  alpha: number,
): void {
  polyPath(ctx, pts);
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = alpha;
  ctx.lineWidth = width;
  ctx.strokeStyle = '#000';
  ctx.stroke();
  ctx.restore();
}

function carveCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function brightDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  blur: number,
): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = blur;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fill();
  ctx.restore();
}

function radialTexture(worldSize: number, stops: Array<[number, number]>, ss = 1): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = worldSize * ss;
  const ctx = canvas.getContext('2d')!;
  const c = canvas.width / 2;
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  for (const [offset, alpha] of stops) {
    grad.addColorStop(offset, `rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return Texture.from(canvas);
}

export function createTextures(): GameTextures {
  // Soft additive particle / glow dot
  const particle = radialTexture(32, [
    [0, 1],
    [0.18, 0.95],
    [0.4, 0.45],
    [0.7, 0.12],
    [1, 0],
  ]);

  const nebula = radialTexture(
    256,
    [
      [0, 0.8],
      [0.25, 0.45],
      [0.55, 0.14],
      [0.8, 0.03],
      [1, 0],
    ],
    1,
  );

  // Shockwave ring
  const ring = canvasTexture(128, (ctx) => {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    for (let i = 0; i < 2; i++) {
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, RING_TEX_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, RING_TEX_RADIUS - 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Enemy plasma orb
  const orb = canvasTexture(40, (ctx) => {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 17);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.4)');
    grad.addColorStop(0.8, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
  });

  // Player bullet (points up)
  const bullet = canvasTexture(48, (ctx) => {
    const pts: Pt[] = [
      [0, -14],
      [2.6, -10],
      [2.6, 8],
      [0, 11],
      [-2.6, 8],
      [-2.6, -10],
    ];
    glowFill(ctx, pts, 8, 1, 2);
  });

  // Player ship (points up)
  const ship = canvasTexture(64, (ctx) => {
    const hull: Pt[] = [
      [0, -22],
      [4.5, -8],
      [16, 10],
      [11.5, 15.5],
      [4.5, 10],
      [0, 15],
      [-4.5, 10],
      [-11.5, 15.5],
      [-16, 10],
      [-4.5, -8],
    ];
    glowFill(ctx, hull, 11, 1, 2);
    // carve intake fins
    carveStroke(
      ctx,
      [
        [-8.5, 9],
        [-10.5, 16],
        [-14, 11],
      ],
      2.2,
      0.75,
    );
    carveStroke(
      ctx,
      [
        [8.5, 9],
        [10.5, 16],
        [14, 11],
      ],
      2.2,
      0.75,
    );
    // cockpit slit
    carveStroke(
      ctx,
      [
        [0, -13],
        [0, 1],
      ],
      2.4,
      0.55,
    );
    brightDot(ctx, 0, -5, 2.1, 7);
  });

  // --- Fleet silhouettes (all face up; cosmetic wings only) ------------------
  const shipKestrel = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -22],
        [4.5, -9],
        [23, 12],
        [19, 17],
        [6.5, 8],
        [0, 14],
        [-6.5, 8],
        [-19, 17],
        [-23, 12],
        [-4.5, -9],
      ],
      10,
      1,
      2,
    );
    carveStroke(ctx, [[0, -12], [0, 2]], 2.2, 0.55);
    carveStroke(ctx, [[12, 8], [17, 13]], 2, 0.7);
    carveStroke(ctx, [[-12, 8], [-17, 13]], 2, 0.7);
    brightDot(ctx, 0, 4, 2.2, 7);
  });

  const shipBastion = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -21],
        [15, -13],
        [19, 5],
        [11, 17],
        [-11, 17],
        [-19, 5],
        [-15, -13],
      ],
      11,
      1,
      2,
    );
    carveStroke(ctx, [[0, -13], [8, -8], [10, 4], [5, 10], [-5, 10], [-10, 4], [-8, -8]], 2.4, 0.7);
    carveCircle(ctx, 0, -2, 3.2, 0.75);
    brightDot(ctx, 0, 6, 2.4, 7);
  });

  const shipSpecter = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -22],
        [9, -10],
        [15, 8],
        [9, 14],
        [4.5, 6],
        [0, 13],
        [-4.5, 6],
        [-9, 14],
        [-15, 8],
        [-9, -10],
      ],
      10,
      1,
      2,
    );
    carveCircle(ctx, 0, -3, 8.5, 0.82);
    carveStroke(ctx, [[0, -22], [0, -12]], 2.2, 0.7);
    brightDot(ctx, 0, 6, 2, 7);
  });

  const shipHive = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [-4, -19],
        [-14, -6],
        [-14, 10],
        [-7, 16],
        [-3, 8],
      ],
      9,
      1,
      2,
    );
    glowFill(
      ctx,
      [
        [4, -19],
        [14, -6],
        [14, 10],
        [7, 16],
        [3, 8],
      ],
      9,
      1,
      2,
    );
    glowFill(
      ctx,
      [
        [0, -8],
        [4.5, 0],
        [0, 9],
        [-4.5, 0],
      ],
      6,
      1,
      2,
    );
    brightDot(ctx, 0, 0, 2, 7);
    brightDot(ctx, -10, 4, 1.6, 5);
    brightDot(ctx, 10, 4, 1.6, 5);
  });

  const shipEclipse = canvasTexture(64, (ctx) => {
    glowFill(ctx, ngon(18, 19), 9, 1, 2);
    carveCircle(ctx, 0, 0, 11.5, 1);
    glowFill(
      ctx,
      [
        [0, -23],
        [5.5, -15],
        [-5.5, -15],
      ],
      6,
      1,
      2,
    );
    glowFill(
      ctx,
      [
        [0, 10],
        [4.5, 18],
        [-4.5, 18],
      ],
      6,
      0.9,
      2,
    );
    brightDot(ctx, 0, -14, 1.8, 6);
    brightDot(ctx, 0, 0, 2.2, 6);
  });

  // --- New hostile silhouettes ------------------------------------------------
  const raider = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -21],
        [15, 14],
        [0, 7],
        [-15, 14],
      ],
      10,
      1,
      2,
    );
    carveStroke(ctx, [[-9, 4], [9, 4]], 2.4, 0.85);
    carveStroke(ctx, [[-6, 10], [6, 10]], 2.2, 0.85);
    brightDot(ctx, 0, -5, 2.4, 6);
  });

  const mirror = canvasTexture(72, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -17],
        [16, 0],
        [0, 17],
        [-16, 0],
      ],
      11,
      1,
      2,
    );
    carveStroke(
      ctx,
      [
        [0, -10],
        [10, 0],
        [0, 10],
        [-10, 0],
      ],
      2.6,
      0.72,
    );
    // Front shield arc (the diamond faces "up").
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 8;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 25, -Math.PI * 0.74, -Math.PI * 0.26);
    ctx.stroke();
    ctx.restore();
    brightDot(ctx, 0, 0, 3, 7);
  });

  const leech = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -17],
        [10, -5],
        [11, 9],
        [0, 17],
        [-11, 9],
        [-10, -5],
      ],
      10,
      1,
      2,
    );
    carveCircle(ctx, 0, 2, 5.2, 0.8);
    carveStroke(ctx, [[0, -17], [0, -9]], 2.2, 0.6);
    brightDot(ctx, 0, 2, 2.4, 6);
  });

  const echo = canvasTexture(64, (ctx) => {
    // Hollow decoy: outline only, dashed, no solid core.
    const pts = ngon(6, 16, Math.PI / 6);
    polyPath(ctx, pts);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 5;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();
    polyPath(ctx, ngon(6, 7, Math.PI / 6));
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.restore();
  });

  const dummy = canvasTexture(160, (ctx) => {
    glowFill(ctx, ngon(6, 44, Math.PI / 6), 12, 1, 2);
    carveStroke(ctx, ngon(6, 32, Math.PI / 6), 3.4, 0.8);
    carveCircle(ctx, 0, 0, 24, 0.85);
    carveStroke(ctx, [[0, -34], [0, 34]], 2, 0.5);
    carveStroke(ctx, [[-34, 0], [34, 0]], 2, 0.5);
    brightDot(ctx, 0, 0, 5, 8);
  });

  // --- Bosses -----------------------------------------------------------------
  const prism = canvasTexture(200, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -76],
        [34, -18],
        [21, 12],
        [0, 74],
        [-21, 12],
        [-34, -18],
      ],
      16,
      1,
      3,
    );
    carveStroke(ctx, [[0, -60], [0, 58]], 3.6, 0.7);
    carveStroke(ctx, [[0, -20], [24, -12]], 2.8, 0.6);
    carveStroke(ctx, [[0, -20], [-24, -12]], 2.8, 0.6);
    carveCircle(ctx, 0, -20, 13, 0.85);
    brightDot(ctx, 0, -20, 8, 12);
  });

  const crucible = canvasTexture(220, (ctx) => {
    glowFill(ctx, ngon(8, 80, Math.PI / 8), 16, 1, 3);
    carveCircle(ctx, 0, 0, 52, 1);
    // Re-fill the core and vent notches.
    glowFill(ctx, ngon(6, 26, 0), 8, 1, 2);
    carveStroke(ctx, ngon(6, 15, 0), 2.6, 0.7);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
      glowFill(ctx, ngon(6, 8, a), 5, 1, 2);
      carveCircle(ctx, Math.cos(a) * 64, Math.sin(a) * 64, 5, 0.9);
    }
    brightDot(ctx, 0, 0, 9, 10);
  });

  const binary = canvasTexture(128, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -38],
        [25, 20],
        [0, 8],
        [-25, 20],
      ],
      14,
      1,
      3,
    );
    carveStroke(ctx, [[0, -24], [0, 4]], 3.2, 0.65);
    carveCircle(ctx, 0, -6, 8, 0.85);
    brightDot(ctx, 0, 2, 5, 9);
  });

  const choir = canvasTexture(240, (ctx) => {
    // Ring body
    glowFill(ctx, ngon(18, 80), 16, 1, 3);
    carveCircle(ctx, 0, 0, 54, 1);
    // Crown spikes
    glowFill(ctx, [[-66, 6], [-74, -44], [-38, -26], [-36, 10]], 10, 1, 2);
    glowFill(ctx, [[66, 6], [74, -44], [38, -26], [36, 10]], 10, 1, 2);
    glowFill(ctx, [[-22, -30], [0, -78], [22, -30]], 10, 1, 2);
    carveStroke(ctx, [[0, -20], [0, 20]], 2.6, 0.5);
    brightDot(ctx, 0, 0, 12, 14);
    brightDot(ctx, -72, -42, 5, 8);
    brightDot(ctx, 72, -42, 5, 8);
    brightDot(ctx, 0, -76, 6, 9);
  });

  // Hexagonal core pickup (tinted by the active ship's emblem colour at runtime)
  const core = canvasTexture(64, (ctx) => {
    glowFill(ctx, ngon(6, 17, Math.PI / 6), 9, 1, 2);
    carveStroke(ctx, ngon(6, 11, Math.PI / 6), 2.6, 0.9);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      brightDot(ctx, Math.cos(a) * 17, Math.sin(a) * 17, 1.8, 5);
    }
    brightDot(ctx, 0, 0, 3.4, 7);
  });

  // Grunt (pink hexagon)
  const grunt = canvasTexture(72, (ctx) => {
    glowFill(ctx, ngon(6, 15, Math.PI / 6), 11, 1, 2);
    carveStroke(ctx, ngon(6, 8.5, Math.PI / 6), 2.4, 0.72);
    brightDot(ctx, 0, 0, 3.2, 7);
  });

  // Darter (amber triangle)
  const darter = canvasTexture(64, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -19],
        [12, 13],
        [0, 6.5],
        [-12, 13],
      ],
      10,
      1,
      2,
    );
    carveStroke(
      ctx,
      [
        [0, -11],
        [0, 2],
      ],
      2,
      0.6,
    );
    brightDot(ctx, 0, 5, 2.2, 6);
  });

  // Shooter (violet diamond)
  const shooter = canvasTexture(80, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -18],
        [18, 0],
        [0, 18],
        [-18, 0],
      ],
      12,
      1,
      2,
    );
    carveStroke(
      ctx,
      [
        [0, -11],
        [11, 0],
        [0, 11],
        [-11, 0],
      ],
      2.6,
      0.72,
    );
    brightDot(ctx, 0, 0, 3.6, 8);
  });

  // Tank (mint hexagon)
  const tank = canvasTexture(120, (ctx) => {
    glowFill(ctx, ngon(6, 31, 0), 14, 1, 2);
    carveStroke(ctx, ngon(6, 21, 0), 3.4, 0.78);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      carveCircle(ctx, Math.cos(a) * 26, Math.sin(a) * 26, 2.6, 0.85);
    }
    brightDot(ctx, 0, 0, 8, 10);
  });

  // Boss Warden (orange 8-point star construct)
  const boss = canvasTexture(220, (ctx) => {
    const star: Pt[] = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 78 : 56;
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      star.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    glowFill(ctx, star, 18, 1, 3);
    carveStroke(ctx, ngon(8, 44, Math.PI / 8), 4.5, 0.8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      carveCircle(ctx, Math.cos(a) * 50, Math.sin(a) * 50, 3.8, 0.9);
    }
    carveStroke(ctx, ngon(4, 27, Math.PI / 4), 3, 0.65);
    brightDot(ctx, 0, 0, 15, 16);
  });

  // Energy shard
  const shard = canvasTexture(40, (ctx) => {
    glowFill(
      ctx,
      [
        [0, -9],
        [5.5, 0],
        [0, 9],
        [-5.5, 0],
      ],
      8,
      1,
      2,
    );
    brightDot(ctx, 0, 0, 2.2, 5);
  });

  // Health pickup
  const health = canvasTexture(48, (ctx) => {
    const arm = 3.6;
    const len = 11.5;
    glowFill(
      ctx,
      [
        [-arm, -len],
        [arm, -len],
        [arm, -arm],
        [len, -arm],
        [len, arm],
        [arm, arm],
        [arm, len],
        [-arm, len],
        [-arm, arm],
        [-len, arm],
        [-len, -arm],
        [-arm, -arm],
      ],
      8,
      1,
      2,
    );
  });

  // Tileable tactical grid texture (160 logical px per tile, 80px sub-cells)
  const grid = canvasTexture(160, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.17)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -80);
    ctx.lineTo(0, 80);
    ctx.moveTo(-80, 0);
    ctx.lineTo(80, 0);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.56)';
    ctx.lineWidth = 1.25;
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(-79.5, -80);
    ctx.lineTo(-79.5, 80);
    ctx.moveTo(-80, -79.5);
    ctx.lineTo(80, -79.5);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-79.5, -67.5);
    ctx.lineTo(-79.5, -79.5);
    ctx.lineTo(-67.5, -79.5);
    ctx.moveTo(79.5, -67.5);
    ctx.lineTo(79.5, -79.5);
    ctx.lineTo(67.5, -79.5);
    ctx.moveTo(-79.5, 67.5);
    ctx.lineTo(-79.5, 79.5);
    ctx.lineTo(-67.5, 79.5);
    ctx.moveTo(79.5, 67.5);
    ctx.lineTo(79.5, 79.5);
    ctx.lineTo(67.5, 79.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(5.5, 0);
    ctx.lineTo(0, 5.5);
    ctx.lineTo(-5.5, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Deep-space backdrop gradient.
  const backdrop = (() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const base = ctx.createRadialGradient(
      size * 0.5,
      size * 0.42,
      size * 0.04,
      size * 0.5,
      size * 0.52,
      size * 0.78,
    );
    base.addColorStop(0, '#0a132a');
    base.addColorStop(0.42, '#060b1b');
    base.addColorStop(0.78, '#03060f');
    base.addColorStop(1, '#020309');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    const upper = ctx.createRadialGradient(size * 0.78, size * 0.14, 0, size * 0.78, size * 0.14, size * 0.55);
    upper.addColorStop(0, 'rgba(30,66,150,0.18)');
    upper.addColorStop(1, 'rgba(30,66,150,0)');
    ctx.fillStyle = upper;
    ctx.fillRect(0, 0, size, size);
    const lower = ctx.createRadialGradient(size * 0.16, size * 0.86, 0, size * 0.16, size * 0.86, size * 0.5);
    lower.addColorStop(0, 'rgba(16,78,96,0.12)');
    lower.addColorStop(1, 'rgba(16,78,96,0)');
    ctx.fillStyle = lower;
    ctx.fillRect(0, 0, size, size);
    return Texture.from(canvas);
  })();

  // Organic wispy nebula band, tinted per sector.
  const nebulaWisp = (() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    let seed = 0x9e3779b9;
    const rnd = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 95; i++) {
      const t = i / 94;
      const x = size * (0.05 + t * 0.9) + (rnd() - 0.5) * size * 0.07;
      const y = size * (0.5 + Math.sin(t * 5.2 + 0.4) * 0.09 + (rnd() - 0.5) * 0.2);
      const r = size * (0.035 + rnd() * 0.085);
      const a = 0.05 + rnd() * 0.09;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255,255,255,${(a * 0.35).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.14,
      size * 0.5,
      size * 0.5,
      size * 0.56,
    );
    mask.addColorStop(0, 'rgba(0,0,0,1)');
    mask.addColorStop(0.62, 'rgba(0,0,0,0.72)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, size, size);
    return Texture.from(canvas);
  })();

  // One soft-edged dust lane, reused at opposite edges of the combat arena.
  // Bake the turbulent detail once, not in the frame loop.
  const starCloud = (() => {
    const canvas = document.createElement('canvas');
    const w = canvas.width = 640;
    const h = canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(w, h);
    let seed = 1977;
    const noise = new Float32Array(256 * 256);
    for (let i = 0; i < noise.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      noise[i] = seed / 4294967296 - 0.5;
    }
    function sample(x: number, y: number): number {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const a = (iy & 255) << 8;
      const b = ((iy + 1) & 255) << 8;
      const l = ix & 255;
      const r = (ix + 1) & 255;
      let u = x - ix;
      let v = y - iy;
      u *= u * (3 - 2 * u);
      v *= v * (3 - 2 * v);
      return (noise[a + l] * (1 - u) + noise[a + r] * u) * (1 - v)
        + (noise[b + l] * (1 - u) + noise[b + r] * u) * v;
    }
    for (let y = 0; y < h; y++) {
      const v = y / h - 0.5;
      for (let x = 0; x < w; x++) {
        const u = x / w - 0.5;
        const edge = 1 - 4 * (u * u + v * v);
        if (edge <= 0) continue;
        const warp = sample(u * 6, v * 5) * 0.21 + sample(u * 16, v * 16) * 0.07;
        const lane = v + u * 0.52 + warp;
        let dust = 0;
        for (let f = 8, weight = 1; f <= 256; f *= 2, weight *= 0.62) {
          dust += sample(u * f, lane * f * 1.35) * weight;
        }
        const density = Math.max(0, 0.55 + dust);
        const glow = Math.exp(-lane * lane * 24) + 0.6 * Math.exp(-lane * lane * 360);
        const i = (y * w + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
        image.data[i + 3] = 150 * edge * glow * density * density;
      }
    }
    ctx.putImageData(image, 0, 0);
    // Distant pinpoints travel with the cloud, behind the moving foreground stars.
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 900; i++) {
      const x = Math.floor((noise[i] + 0.5) * w);
      const y = Math.floor((noise[i + 900] + 0.5) * h);
      const edge = 1 - (2 * x / w - 1) ** 2 - (2 * y / h - 1) ** 2;
      if (edge <= 0) continue;
      ctx.globalAlpha = edge * (0.55 + noise[i + 1800] * 0.85);
      ctx.fillRect(x, y, 1, 1);
    }
    return Texture.from(canvas);
  })();

  // Four-point star glint.
  const sparkle = canvasTexture(32, (ctx) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 6;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(1.25, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(-1.25, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-15, 0);
    ctx.lineTo(0, 1.25);
    ctx.lineTo(15, 0);
    ctx.lineTo(0, -1.25);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.45;
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      ctx.save();
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(0.8, 0);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Faint holographic planet with orbital rings.
  const planet = (() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.215;

    const halo = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, r * 1.7);
    halo.addColorStop(0, 'rgba(255,255,255,0.22)');
    halo.addColorStop(0.45, 'rgba(255,255,255,0.07)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const body = ctx.createRadialGradient(cx - r * 0.42, cy - r * 0.5, r * 0.08, cx, cy, r * 1.2);
    body.addColorStop(0, 'rgba(255,255,255,0.24)');
    body.addColorStop(0.45, 'rgba(255,255,255,0.09)');
    body.addColorStop(1, 'rgba(255,255,255,0.012)');
    ctx.fillStyle = body;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    for (let i = 0; i < 8; i++) {
      const y = cy + (i - 3.5) * r * 0.23;
      const bend = (i % 2 === 0 ? 1 : -1) * r * 0.12;
      ctx.strokeStyle = `rgba(255,255,255,${(0.045 + (i % 3) * 0.018).toFixed(3)})`;
      ctx.lineWidth = r * (0.035 + (i % 2) * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx - r, y);
      ctx.quadraticCurveTo(cx, y + bend, cx + r, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.86)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 1.5, -2.55, -0.55);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.38);
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.72, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 5; i++) {
      const a = 0.35 + i * 1.12;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.72, Math.sin(a) * r * 0.42, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    return Texture.from(canvas);
  })();

  // Soft expanding scan pulse.
  const pulseRing = (() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const c = size / 2;
    const grad = ctx.createRadialGradient(c, c, size * 0.28, c, c, size * 0.5);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.025)');
    grad.addColorStop(0.67, 'rgba(255,255,255,0.28)');
    grad.addColorStop(0.73, 'rgba(255,255,255,0.1)');
    grad.addColorStop(0.84, 'rgba(255,255,255,0.035)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return Texture.from(canvas);
  })();

  // Sweeping light band.
  const sheen = (() => {
    const w = 512;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.34, 'rgba(255,255,255,0.015)');
    grad.addColorStop(0.47, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.53, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.66, 'rgba(255,255,255,0.015)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createLinearGradient(0, 0, 0, h);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.28, 'rgba(0,0,0,0.45)');
    mask.addColorStop(0.5, 'rgba(0,0,0,1)');
    mask.addColorStop(0.72, 'rgba(0,0,0,0.45)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, w, h);
    return Texture.from(canvas);
  })();

  // Screen vignette
  const vignette = (() => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.22,
      size / 2,
      size / 2,
      size * 0.72,
    );
    grad.addColorStop(0, 'rgba(2,2,10,0)');
    grad.addColorStop(0.55, 'rgba(2,2,10,0.18)');
    grad.addColorStop(0.82, 'rgba(2,2,10,0.62)');
    grad.addColorStop(1, 'rgba(1,1,6,0.92)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return Texture.from(canvas);
  })();

  return {
    particle,
    nebula,
    ring,
    orb,
    bullet,
    ship,
    ships: {
      vanguard: ship,
      kestrel: shipKestrel,
      bastion: shipBastion,
      specter: shipSpecter,
      hive: shipHive,
      eclipse: shipEclipse,
    },
    grunt,
    darter,
    shooter,
    tank,
    boss,
    raider,
    mirror,
    leech,
    echo,
    dummy,
    prism,
    crucible,
    binary,
    choir,
    core,
    shard,
    health,
    grid,
    vignette,
    backdrop,
    nebulaWisp,
    starCloud,
    sparkle,
    planet,
    pulseRing,
    sheen,
  };
}
