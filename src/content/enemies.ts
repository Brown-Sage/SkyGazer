export type EnemyKind =
  | 'grunt'
  | 'darter'
  | 'shooter'
  | 'tank'
  | 'boss'
  | 'raider'
  | 'mirror'
  | 'leech'
  | 'echo'
  | 'dummy';

export type EliteTrait = 'armor' | 'speed';

export type EnemyTex =
  | 'grunt'
  | 'darter'
  | 'shooter'
  | 'tank'
  | 'boss'
  | 'raider'
  | 'mirror'
  | 'leech'
  | 'echo'
  | 'dummy'
  | 'prism'
  | 'crucible'
  | 'binary'
  | 'choir';

export type BossId = 'warden' | 'prism' | 'crucible' | 'binary' | 'choir';

export interface EnemyDef {
  /** Short display name (archive / UI; normal enemies are not named in the Classic HUD). */
  name: string;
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
  grunt: { name: 'Grunt', hp: 2, speed: 150, radius: 14, score: 100, shards: 1, color: 0xff3b7d, tex: 'grunt', spriteScale: 1 },
  darter: { name: 'Darter', hp: 1, speed: 272, radius: 12, score: 150, shards: 1, color: 0xffb02e, tex: 'darter', spriteScale: 1 },
  shooter: { name: 'Shooter', hp: 3, speed: 104, radius: 16, score: 250, shards: 2, color: 0xb266ff, tex: 'shooter', spriteScale: 1 },
  tank: { name: 'Tank', hp: 12, speed: 56, radius: 27, score: 450, shards: 4, color: 0x2ee6a6, tex: 'tank', spriteScale: 1 },
  boss: { name: 'Warden', hp: 90, speed: 46, radius: 54, score: 5000, shards: 22, color: 0xff6a3d, tex: 'boss', spriteScale: 0.85 },
  raider: { name: 'Raider', hp: 4, speed: 118, radius: 16, score: 200, shards: 1, color: 0xff5a5a, tex: 'raider', spriteScale: 1 },
  mirror: { name: 'Mirror', hp: 5, speed: 82, radius: 17, score: 300, shards: 2, color: 0x7fdcff, tex: 'mirror', spriteScale: 1 },
  leech: { name: 'Leech', hp: 4, speed: 124, radius: 15, score: 220, shards: 1, color: 0xc77dff, tex: 'leech', spriteScale: 1 },
  echo: { name: 'Echo', hp: 1, speed: 140, radius: 14, score: 0, shards: 0, color: 0x8d7dff, tex: 'echo', spriteScale: 1 },
  dummy: { name: 'Target Dummy', hp: 2000, speed: 0, radius: 46, score: 0, shards: 0, color: 0x5df2ff, tex: 'dummy', spriteScale: 1.6 },
};

export const NORMAL_ENEMY_KINDS: EnemyKind[] = ['grunt', 'darter', 'shooter', 'tank', 'raider', 'mirror', 'leech', 'echo'];

export interface BossDef {
  id: BossId;
  name: string;
  subtitle: string;
  color: number;
  accent: number;
  ray: number;
  sector: SectorId;
  hp: number;
  speed: number;
  score: number;
  shards: number;
  tex: EnemyTex;
  blurb: string;
}

export type SectorId = 'relay' | 'glass' | 'forge' | 'gravity' | 'crown';

export interface SectorDef {
  id: SectorId;
  name: string;
  stationName: string;
  color: number;
  accentDim: string;
  hazard: 'none' | 'ice' | 'vents' | 'gravity' | 'cycle';
  hazardName: string;
  hazardDesc: string;
  lesson: string;
  boss: BossId;
}

export const SECTOR_ORDER: SectorId[] = ['relay', 'glass', 'forge', 'gravity', 'crown'];

export const SECTORS: Record<SectorId, SectorDef> = {
  relay: {
    id: 'relay',
    name: 'Relay Zero',
    stationName: 'RELAY ZERO',
    color: 0x5df2ff,
    accentDim: '#5df2ff',
    hazard: 'none',
    hazardName: 'Open grid',
    hazardDesc: 'No environmental hazards. Clean sight lines.',
    lesson: 'Open grid; lane warnings. Learn to move through bullet gaps instead of backing into a corner.',
    boss: 'warden',
  },
  glass: {
    id: 'glass',
    name: 'Glass Belt',
    stationName: 'GLASS BELT',
    color: 0x8fe6ff,
    accentDim: '#8fe6ff',
    hazard: 'ice',
    hazardName: 'Drifting ice',
    hazardDesc: 'Ice blocks block shots. Their lit edges show which way they drift.',
    lesson: 'Drifting ice blocks shots; lit edges show motion. Use cover or break line of sight.',
    boss: 'prism',
  },
  forge: {
    id: 'forge',
    name: 'Solar Forge',
    stationName: 'SOLAR FORGE',
    color: 0xffb14d,
    accentDim: '#ffb14d',
    hazard: 'vents',
    hazardName: 'Vent pulses',
    hazardDesc: 'Vents flash, then pulse. The gaps between them are always safe.',
    lesson: 'Vents flash then pulse; safe gaps stay visible. Watch the flash, not the blast.',
    boss: 'crucible',
  },
  gravity: {
    id: 'gravity',
    name: 'Gravity Well',
    stationName: 'GRAVITY WELL',
    color: 0xb48cff,
    accentDim: '#b48cff',
    hazard: 'gravity',
    hazardName: 'Pull fields',
    hazardDesc: 'Arrows mark temporary pull fields that drag ships toward their centre.',
    lesson: 'Arrows indicate temporary pull fields. Fight the pull — or ride it out of danger.',
    boss: 'binary',
  },
  crown: {
    id: 'crown',
    name: 'Crown Array',
    stationName: 'CROWN ARRAY',
    color: 0xffe8a8,
    accentDim: '#ffe8a8',
    hazard: 'cycle',
    hazardName: 'Rotating hazards',
    hazardDesc: 'Cycles through earlier hazards one at a time — never all at once.',
    lesson: 'Alternating previous hazards, never all at once. Keep one eye on which signal is lit.',
    boss: 'choir',
  },
};

export const BOSS_ORDER: BossId[] = ['warden', 'prism', 'crucible', 'binary', 'choir'];

export const BOSSES: Record<BossId, BossDef> = {
  warden: {
    id: 'warden',
    name: 'WARDEN',
    subtitle: 'Relay gatekeeper',
    color: 0xff6a3d,
    accent: 0xffd08a,
    ray: 1,
    sector: 'relay',
    hp: 90,
    speed: 46,
    score: 5000,
    shards: 22,
    tex: 'boss',
    blurb: 'Ring, fan and spiral barrages. Enrages at half health. Move through the gaps.',
  },
  prism: {
    id: 'prism',
    name: 'PRISM',
    subtitle: 'Glass Belt refraction',
    color: 0x8fe6ff,
    accent: 0xffffff,
    ray: 1,
    sector: 'glass',
    hp: 96,
    speed: 58,
    score: 6000,
    shards: 24,
    tex: 'prism',
    blurb: 'Two destructible mirrors outline reflected beams before they fire. Break both for a long exposed phase; otherwise take the short opening after each sweep.',
  },
  crucible: {
    id: 'crucible',
    name: 'CRUCIBLE',
    subtitle: 'Solar Forge furnace',
    color: 0xffb14d,
    accent: 0xff5a2e,
    ray: 2,
    sector: 'forge',
    hp: 110,
    speed: 42,
    score: 7000,
    shards: 26,
    tex: 'crucible',
    blurb: 'Armoured until it slams. During the opening, shoot three vent nodes to cancel the next pulse and extend the opening.',
  },
  binary: {
    id: 'binary',
    name: 'BINARY',
    subtitle: 'Twin gravity hulls',
    color: 0xb48cff,
    accent: 0xff7ae0,
    ray: 2,
    sector: 'gravity',
    hp: 78,
    speed: 112,
    score: 7500,
    shards: 26,
    tex: 'binary',
    blurb: 'Two ships alternate chase and ranged fire while a warned tether sweeps between them. The survivor accelerates.',
  },
  choir: {
    id: 'choir',
    name: 'THE CHOIR',
    subtitle: 'Crown Array defense network',
    color: 0xffe8a8,
    accent: 0xff4fd8,
    ray: 3,
    sector: 'crown',
    hp: 150,
    speed: 50,
    score: 10000,
    shards: 30,
    tex: 'choir',
    blurb: 'Phase one repeats learned patterns. Phase two adds destructible emitters. The final third rotates a ring with two clear exits and ends in an exposed damage race with repeating safe gaps.',
  },
};

export interface ArchiveEntry {
  id: string;
  name: string;
  family: 'Enemy' | 'Boss';
  shape: 'hex' | 'arrow' | 'diamond' | 'hexring' | 'star' | 'striped' | 'mirror' | 'leech' | 'hollow' | 'prism' | 'ring' | 'twin' | 'crown';
  color: number;
  tip: string;
  detail: string;
}

export const ARCHIVE: ArchiveEntry[] = [
  {
    id: 'grunt',
    name: 'GRUNT',
    family: 'Enemy',
    shape: 'hex',
    color: 0xff3b7d,
    tip: 'Keep moving sideways. Grunts wobble toward you and are easy to string together for combo.',
    detail: 'Pink hex chaser. Pressures you with numbers; splits nothing, misses a lot.',
  },
  {
    id: 'darter',
    name: 'DARTER',
    family: 'Enemy',
    shape: 'arrow',
    color: 0xffb02e,
    tip: 'Dash through or across its line — a Darter folds to a single shot but weaves fast.',
    detail: 'Amber arrow. Fast flanker that weaves along its approach.',
  },
  {
    id: 'shooter',
    name: 'SHOOTER',
    family: 'Enemy',
    shape: 'diamond',
    color: 0xb266ff,
    tip: 'It telegraphs, then fires a lane. Strafe out of the lane and return fire during the cooldown.',
    detail: 'Violet diamond. Keeps its distance and denies a lane with aimed plasma.',
  },
  {
    id: 'tank',
    name: 'TANK',
    family: 'Enemy',
    shape: 'hexring',
    color: 0x2ee6a6,
    tip: 'Kill it at range and be ready for two minis. Nova or a piercing Lance clears the split.',
    detail: 'Mint hex bruiser. Slow, armoured hull; splits into two smaller Grunts on destruction.',
  },
  {
    id: 'raider',
    name: 'RAIDER',
    family: 'Enemy',
    shape: 'striped',
    color: 0xff5a5a,
    tip: 'Follow the dotted path. Intercept raiders early with any primary — the relay cannot dodge.',
    detail: 'Striped prow with a dotted path to its objective. In Guard missions it ignores you and goes for the relay.',
  },
  {
    id: 'mirror',
    name: 'MIRROR',
    family: 'Enemy',
    shape: 'mirror',
    color: 0x7fdcff,
    tip: 'Its diamond shield covers the front. Dash or circle around to hit its open flank.',
    detail: 'Projects a directional shield toward you. Shots from the open side land normally.',
  },
  {
    id: 'leech',
    name: 'LEECH',
    family: 'Enemy',
    shape: 'leech',
    color: 0xc77dff,
    tip: 'A tether slows you until you break line by distance, dash out, or shoot the Leech.',
    detail: 'Tether slows movement until broken by distance or damage. It needs a short recovery before re-tethering.',
  },
  {
    id: 'echo',
    name: 'ECHO',
    family: 'Enemy',
    shape: 'hollow',
    color: 0x8d7dff,
    tip: 'Hollow outlines are decoys: they cannot hurt or reward you. Learn the silhouettes before firing.',
    detail: 'Hollow outline that mimics a formation and dissolves on contact with a shot. No damage, no reward.',
  },
  {
    id: 'warden',
    name: 'WARDEN',
    family: 'Boss',
    shape: 'star',
    color: 0xff6a3d,
    tip: 'Save a dash for the ring burst and slide through the gaps. Enrages at half health.',
    detail: 'Orange eight-point star. Ring, fan and spiral attacks with periodic summons.',
  },
  {
    id: 'prism',
    name: 'PRISM',
    family: 'Boss',
    shape: 'prism',
    color: 0x8fe6ff,
    tip: 'Read the outlined beam paths, break both mirrors to force a long exposed phase, then unload.',
    detail: 'Two destructible mirrors outline reflected beams before firing. Sweeps leave a short opening if the mirrors survive.',
  },
  {
    id: 'crucible',
    name: 'CRUCIBLE',
    family: 'Boss',
    shape: 'ring',
    color: 0xffb14d,
    tip: 'Armour only opens after a slam. Shoot the three vent nodes during the opening to cancel the next pulse.',
    detail: 'Armoured ring. Vent nodes return each cycle; destroying three cancels the next pulse and extends the opening.',
  },
  {
    id: 'binary',
    name: 'BINARY',
    family: 'Boss',
    shape: 'twin',
    color: 0xb48cff,
    tip: 'The tether is warned before it sweeps. Whittle both hulls together — the survivor accelerates.',
    detail: 'Two ships alternate chase and ranged attacks. A warned tether sweeps between them. Kill the twins within 8 s for the feat.',
  },
  {
    id: 'choir',
    name: 'THE CHOIR',
    family: 'Boss',
    shape: 'crown',
    color: 0xffe8a8,
    tip: 'Phase two emitters can be destroyed. In the final ring, count the two gaps and move with the rotation.',
    detail: 'Repeats learned patterns, adds destructible emitters, then rotates a ring with two clear exits. Ends in an exposed damage race with repeating safe gaps.',
  },
];

export interface PaintDef {
  id: string;
  name: string;
  scope: 'any' | 'ship';
  ship?: string;
  unlock: { type: 'free' } | { type: 'stars'; n: number } | { type: 'livery'; ship: string } | { type: 'bossrush' };
  requirement: string;
  /** Null colours mean "use ship stock colours". */
  primary: number | null;
  accent: number | null;
  desc: string;
}

export const PAINTS: PaintDef[] = [
  { id: 'stock', name: 'Factory Finish', scope: 'any', unlock: { type: 'free' }, requirement: 'Always available', primary: null, accent: null, desc: 'Stock hull colours.' },
  { id: 'stars20', name: 'Copper Meridian', scope: 'any', unlock: { type: 'stars', n: 20 }, requirement: 'Earn 20 career stars', primary: 0xffa657, accent: 0xffe0b0, desc: 'Warm copper with pale gold trim.' },
  { id: 'stars40', name: 'Eventide', scope: 'any', unlock: { type: 'stars', n: 40 }, requirement: 'Earn 40 career stars', primary: 0x9f8cff, accent: 0xe8e0ff, desc: 'Dusk violet with ice-white trim.' },
  { id: 'stars60', name: 'White Star', scope: 'any', unlock: { type: 'stars', n: 60 }, requirement: 'Earn all 60 career stars', primary: 0xffffff, accent: 0xffe27a, desc: 'Brilliant white hull with solar-gold engines.' },
  { id: 'bossrush', name: 'Gauntlet Crimson', scope: 'any', unlock: { type: 'bossrush' }, requirement: 'Clear Boss Rush once', primary: 0xff3d5a, accent: 0xffd166, desc: 'Exclusive paint for completing the five-boss gauntlet.' },
  { id: 'vanguard:livery', name: 'Vanguard Livery', scope: 'ship', ship: 'vanguard', unlock: { type: 'livery', ship: 'vanguard' }, requirement: 'Defeat 3 different career bosses in Vanguard', primary: 0x3dd6ff, accent: 0xfff2a8, desc: 'Mastery livery: azure hull, gold intakes.' },
  { id: 'kestrel:livery', name: 'Kestrel Livery', scope: 'ship', ship: 'kestrel', unlock: { type: 'livery', ship: 'kestrel' }, requirement: 'Defeat 3 different career bosses in Kestrel', primary: 0xd4ff5c, accent: 0xff8ad8, desc: 'Mastery livery: acid lime with magenta wingtips.' },
  { id: 'bastion:livery', name: 'Bastion Livery', scope: 'ship', ship: 'bastion', unlock: { type: 'livery', ship: 'bastion' }, requirement: 'Defeat 3 different career bosses in Bastion', primary: 0xffdf7a, accent: 0x6ef0ff, desc: 'Mastery livery: royal gold with ice-blue core.' },
  { id: 'specter:livery', name: 'Specter Livery', scope: 'ship', ship: 'specter', unlock: { type: 'livery', ship: 'specter' }, requirement: 'Defeat 3 different career bosses in Specter', primary: 0xd7b8ff, accent: 0x65ffcf, desc: 'Mastery livery: pale violet with mint vanishing trail.' },
  { id: 'hive:livery', name: 'Hive Livery', scope: 'ship', ship: 'hive', unlock: { type: 'livery', ship: 'hive' }, requirement: 'Defeat 3 different career bosses in Hive', primary: 0x6dffd0, accent: 0xffe066, desc: 'Mastery livery: jade hull, amber swarm.' },
  { id: 'eclipse:livery', name: 'Eclipse Livery', scope: 'ship', ship: 'eclipse', unlock: { type: 'livery', ship: 'eclipse' }, requirement: 'Defeat 3 different career bosses in Eclipse', primary: 0xff7ae6, accent: 0x8ecbff, desc: 'Mastery livery: orchid ring with blue corona.' },
];

export const PAINT_MAP: Record<string, PaintDef> = Object.fromEntries(PAINTS.map((p) => [p.id, p]));
