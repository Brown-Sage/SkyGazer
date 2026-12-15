import { Texture } from 'pixi.js';

export const RING_TEX_RADIUS = 46;

export interface GameTextures {
  particle: Texture;
  nebula: Texture;
  ring: Texture;
  orb: Texture;
  bullet: Texture;
  ship: Texture;
  grunt: Texture;
  darter: Texture;
  shooter: Texture;
  tank: Texture;
  boss: Texture;
  shard: Texture;
  health: Texture;
  grid: Texture;
  vignette: Texture;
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

  // Tileable grid texture (160 logical px per tile)
  const grid = canvasTexture(160, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-79.5, -80);
    ctx.lineTo(-79.5, 80);
    ctx.moveTo(-80, -79.5);
    ctx.lineTo(80, -79.5);
    ctx.stroke();
    // intersection tick
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, 1.4, 0, Math.PI * 2);
    ctx.fill();
  });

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
    grunt,
    darter,
    shooter,
    tank,
    boss,
    shard,
    health,
    grid,
    vignette,
  };
}
