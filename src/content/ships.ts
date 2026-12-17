export type ShipId = 'vanguard' | 'kestrel' | 'bastion' | 'specter' | 'hive' | 'eclipse';
export type RefitTrack = 'drive' | 'systems' | 'reactor';
export type SpecSlot = 'a' | 'b' | null;

export interface SpecializationDef {
  slot: 'a' | 'b';
  name: string;
  benefit: string;
  downside: string;
}

export interface ShipDef {
  id: ShipId;
  name: string;
  role: string;
  silhouette: string;
  color: number;
  accent: number;
  /** Primary weapon display name + description. */
  primaryName: string;
  primaryDesc: string;
  passiveName: string;
  passiveDesc: string;
  skillName: string;
  skillDesc: string;
  /** Base cooldown in seconds. */
  skillCooldown: number;
  coreName: string;
  coreDesc: string;
  ultName: string;
  ultDesc: string;
  hull: number;
  speed: number;
  dashCd: number;
  fireInterval: number;
  specs: [SpecializationDef, SpecializationDef];
  /** Short description shown in the hangar. */
  blurb: string;
}

export const SHIP_ORDER: ShipId[] = ['vanguard', 'kestrel', 'bastion', 'specter', 'hive', 'eclipse'];

export const SHIPS: Record<ShipId, ShipDef> = {
  vanguard: {
    id: 'vanguard',
    name: 'VANGUARD',
    role: 'All-rounder',
    silhouette: 'Cyan delta',
    color: 0x5df2ff,
    accent: 0x9bf8ff,
    primaryName: 'Pulse',
    primaryDesc: 'Rapid single shot. Reliable at every range.',
    passiveName: 'Salvager',
    passiveDesc: '+35% shard attraction radius.',
    skillName: 'Starbreaker',
    skillDesc: 'Break out for 6 damage within 175 units, shove survivors and clear shots within 195. At 0.15 s the ring fractures into eight seeking shards: 3 damage each, distinct targets first, at most 12 total to one enemy. 6 s recovery.',
    skillCooldown: 6,
    coreName: 'Overdrive',
    coreDesc: '+40% fire rate for 8 s.',
    ultName: 'Nova Blast',
    ultDesc: '390-radius blast: 16 damage, clears hostile projectiles, brief protection.',
    hull: 5,
    speed: 430,
    dashCd: 1.05,
    fireInterval: 0.105,
    specs: [
      {
        slot: 'a',
        name: 'Wideband',
        benefit: 'Nova radius +25%',
        downside: 'Nova damage −20%',
      },
      {
        slot: 'b',
        name: 'Focus',
        benefit: 'Nova damage +35%',
        downside: 'Nova radius −20%',
      },
    ],
    blurb: 'The reference hull. No tricks, no holes, no excuses.',
  },
  kestrel: {
    id: 'kestrel',
    name: 'KESTREL',
    role: 'Interceptor',
    silhouette: 'Lime swept wings',
    color: 0xa8ff3d,
    accent: 0xe2ff9c,
    primaryName: 'Needles',
    primaryDesc: 'Twin 0.8-damage needles. At full speed a third needle fires down the center.',
    passiveName: 'Slipstream',
    passiveDesc: 'Above 75% speed: tighter spread and +15% fire rate. At 95%: add a 0.4-damage center needle.',
    skillName: 'Flashwire',
    skillDesc: 'Leave a taunting afterimage: ignition deals 4 damage within 95. For 1.5 s a live wire links it to your ship; enemies it touches take 5 once. On snap, sparked survivors take 3, the decoy bursts for 7 within 175 and clears shots there. 5 s recovery.',
    skillCooldown: 5,
    coreName: 'Jetstream',
    coreDesc: 'Each dash leaves a damaging ribbon for 2 s.',
    ultName: 'Skywrite',
    ultDesc: 'Trace three parallel attack lanes along aim, then sweep them with invulnerable echoes. Keep flying.',
    hull: 4,
    speed: 520,
    dashCd: 0.8,
    fireInterval: 0.15,
    specs: [
      { slot: 'a', name: 'Courier', benefit: 'Dash cooldown −20%', downside: 'Hull −1' },
      { slot: 'b', name: 'Dogfighter', benefit: 'Tighter double volley', downside: 'Cruise speed −8%' },
    ],
    blurb: 'Fast, fragile and always moving. Rewards clean lines and brave dashes.',
  },
  bastion: {
    id: 'bastion',
    name: 'BASTION',
    role: 'Defender',
    silhouette: 'Amber broad hexagon',
    color: 0xffc14d,
    accent: 0xffe6a8,
    primaryName: 'Flak',
    primaryDesc: 'Five longer-reaching pellets. The center round hits for 1.6 and blasts nearby enemies for 1.2 within 85 units.',
    passiveName: 'Plating',
    passiveDesc: 'After 15 s without hull damage, block one hit. Recharge starts after the block.',
    skillName: 'Siege Ram',
    skillDesc: 'Forward slam deals 4 damage and raises a directional shield for 3 s (5 s Fortress). Blocked shots light up to four plates. Press Q again after 0.25 s or wait for expiry to launch the wall 650 units: 8 +1 per lit plate, once per enemy, clearing shots. 7 s recovery.',
    skillCooldown: 7,
    coreName: 'Siege',
    coreDesc: 'Add a long-range center slug to each volley for 8 s.',
    ultName: 'Citadel',
    ultDesc: 'Create a stationary safe dome for 6 s. Blocks hostile bullets at the rim and pulses damage outward every second. Contact still hurts.',
    hull: 7,
    speed: 340,
    dashCd: 1.35,
    fireInterval: 0.34,
    specs: [
      { slot: 'a', name: 'Fortress', benefit: 'Shield lasts 5 s', downside: 'Limited turn speed while active' },
      { slot: 'b', name: 'Breach', benefit: 'Two extra pellets', downside: 'Narrower shield and launched wall' },
    ],
    blurb: 'A slow fortress that turns the arena into a kill box.',
  },
  specter: {
    id: 'specter',
    name: 'SPECTER',
    role: 'Precision',
    silhouette: 'Violet crescent',
    color: 0xb06bff,
    accent: 0xe3ccff,
    primaryName: 'Lance',
    primaryDesc: 'Piercing line shot every 0.24 s. Punishes lined-up targets.',
    passiveName: 'Ambush',
    passiveDesc: 'First shot after a dash deals +50% damage.',
    skillName: 'Deathmark',
    skillDesc: 'Mark the hostile nearest the cursor within 120 (boss parts first): 4 damage now, sever tethers and phase out for up to 1.2 s while firing normally. The first direct primary hit or expiry adds 8 damage and two 360-unit crossing cuts for 5 to other enemies. No target spends no recovery. 6.5 s recovery.',
    skillCooldown: 6.5,
    coreName: 'Refraction',
    coreDesc: 'Each lance repeats at half strength after 0.2 s for 8 s.',
    ultName: 'Zero Line',
    ultDesc: 'A wide piercing beam follows your aim for 3 s at limited turn speed. Move freely; primary pauses.',
    hull: 4,
    speed: 460,
    dashCd: 1.0,
    fireInterval: 0.24,
    specs: [
      { slot: 'a', name: 'Prism', benefit: 'Lance forks after its first hit', downside: 'Primary damage −15%' },
      { slot: 'b', name: 'Needle', benefit: '+30% damage', downside: 'Pierces only one extra target' },
    ],
    blurb: 'A scalpel. One dash, one shot, one very bad day for whatever was in front.',
  },
  hive: {
    id: 'hive',
    name: 'HIVE',
    role: 'Engineer',
    silhouette: 'Mint split hull',
    color: 0x39f5b3,
    accent: 0xbaffea,
    primaryName: 'Beacon',
    primaryDesc: 'Light marking rounds that direct your drones.',
    passiveName: 'Wingmates',
    passiveDesc: 'Two drones hunt within 550 units. Beacon marks a target for 2 s, concentrating faster drone volleys on it.',
    skillName: 'Arc Foundry',
    skillDesc: 'Build a 145-radius pylon triangle around the cursor, dealing 5 inside and shifting inward at arena edges. For 4 s (6 s Command) drones defend it and pulses hit up to five enemies for 2 each second; the final pulse deals 6 across the triangle, then recalls drones. 6 s recovery.',
    skillCooldown: 6,
    coreName: 'Replication',
    coreDesc: 'Two temporary drones join the formation for 8 s.',
    ultName: 'Cloudburst',
    ultDesc: 'Six assault drones orbit you for 6 s, spreading attacks across nearby enemies and converging on a lone boss.',
    hull: 5,
    speed: 385,
    dashCd: 1.15,
    fireInterval: 0.105,
    specs: [
      { slot: 'a', name: 'Escort', benefit: 'Third permanent drone', downside: 'Weaker marking rounds' },
      { slot: 'b', name: 'Command', benefit: 'Arc Foundry lasts +2 s', downside: 'Drones fire slower while following' },
    ],
    blurb: 'Never fights alone. Position your wingmates and let them work.',
  },
  eclipse: {
    id: 'eclipse',
    name: 'ECLIPSE',
    role: 'Controller',
    silhouette: 'Magenta hollow ring',
    color: 0xff4fd8,
    accent: 0xffb3f0,
    primaryName: 'Flux',
    primaryDesc: 'One heavy orb (3 damage), then two lights (1 each). Heavy impacts scatter six fragments into the swarm.',
    passiveName: 'Resonance',
    passiveDesc: 'Every third main-orb hit on the same enemy deals 1.5 extra damage and splashes nearby enemies for 0.9.',
    skillName: 'Binary Crush',
    skillDesc: 'Lock aim and place two 300-unit crescent fronts 240 either side of the cursor. Over 1 s they close inward, dealing 5 damage once and dragging enemies to the seam. Collision detonates the 300×100 seam strip for 8 and clears shots; at most 13 per enemy. 6.5 s recovery.',
    skillCooldown: 6.5,
    coreName: 'Chain Reaction',
    coreDesc: 'Heavy orb impacts chain to one extra nearby target for 8 s.',
    ultName: 'Singularity',
    ultDesc: 'Pull mobs and consume bullets in a marked area for 3 s, then detonate. Bosses take sustained damage plus the blast.',
    hull: 5,
    speed: 405,
    dashCd: 1.1,
    fireInterval: 0.162,
    specs: [
      { slot: 'a', name: 'Orbit', benefit: 'Crush width +30%', downside: 'Sweep 0.5 s shorter' },
      { slot: 'b', name: 'Collapse', benefit: 'Stronger orb splash', downside: 'Smaller splash radius' },
    ],
    blurb: 'Bends the swarm to your will, then pops it all at once.',
  },
};

export interface PrimaryFireView {
  tickGap: number;
  volleysPerSecond: number;
  projectilesPerVolley: number;
  projectilesPerSecond: number;
  rhythm: string;
  summary: string;
}

/** Mirrors the engine's fixed-step cooldown countdown at 60 Hz. */
export function fireGapTicks(interval: number): number {
  let cooldown = Math.max(0, interval);
  for (let ticks = 1; ticks <= 600; ticks++) {
    cooldown -= 1 / 60;
    if (cooldown <= 0) return ticks;
  }
  return 600;
}

export function primaryFireView(shipId: ShipId, spec: SpecSlot = null): PrimaryFireView {
  const tickGap = fireGapTicks(SHIPS[shipId].fireInterval);
  const volleysPerSecond = 60 / tickGap;
  let projectilesPerVolley = 1;
  let rhythm = '1 shot';
  let summary = '1 shot per volley.';

  switch (shipId) {
    case 'vanguard':
      break;
    case 'kestrel':
      projectilesPerVolley = 2;
      rhythm = '2 → 3 needles';
      summary = 'Twin shots at rest. At 95% speed: three needles per volley, 22.5 projectiles/s.';
      break;
    case 'bastion':
      projectilesPerVolley = spec === 'b' ? 7 : 5;
      rhythm = `${projectilesPerVolley} pellets`;
      summary = `${projectilesPerVolley} pellets per volley; the center round reaches farther and explodes on impact.`;
      break;
    case 'specter':
      rhythm = '1 lance';
      summary = '1 piercing lance per volley; stock one-shots a Shooter.';
      break;
    case 'hive':
      rhythm = '1 round';
      summary = '1 marking round per volley; drones fire independently.';
      break;
    case 'eclipse':
      rhythm = 'H 3 · L 1 · L 1';
      summary = 'Aimed orb rhythm: Heavy 3 → Light 1 → Light 1, one orb per volley.';
      break;
  }

  return {
    tickGap,
    volleysPerSecond,
    projectilesPerVolley,
    projectilesPerSecond: volleysPerSecond * projectilesPerVolley,
    rhythm,
    summary,
  };
}

export const REFIT_TRACKS: Array<{ id: RefitTrack; name: string; desc: string; ranks: [string, string] }> = [
  { id: 'drive', name: 'Drive', desc: 'Cruise speed', ranks: ['+4% cruise speed', '+8% cruise speed'] },
  { id: 'systems', name: 'Systems', desc: 'Skill recovery', ranks: ['−5% Q recovery', '−10% Q recovery'] },
  { id: 'reactor', name: 'Reactor', desc: 'Shard charge', ranks: ['+5% charge from shards', '+10% charge from shards'] },
];

export const REFIT_COST: [number, number] = [100, 200];

export function specId(ship: ShipId, slot: 'a' | 'b'): string {
  return `${ship}:${slot}`;
}

export function hullLabel(ship: ShipId): string {
  return `${SHIPS[ship].hull} hull · ${SHIPS[ship].speed} u/s`;
}
