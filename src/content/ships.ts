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
    skillName: 'Repulsor',
    skillDesc: 'Detonate a kinetic shockwave: 5 damage in a 155-radius blast, knock enemies back and clear nearby bullets. 6 s recovery.',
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
    primaryDesc: 'Pairs of narrow, fast shots with a light spread.',
    passiveName: 'Slipstream',
    passiveDesc: 'Moving above 75% cruise speed tightens spread and adds 15% fire rate.',
    skillName: 'Afterimage',
    skillDesc: 'Leave a taunting afterimage for 2.5 s. It detonates for 7 damage in a 195-radius lime blast and clears bullets in the blast. 5 s recovery.',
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
    primaryDesc: 'Short five-pellet fan. Devastating up close.',
    passiveName: 'Plating',
    passiveDesc: 'After 15 s without hull damage, block one hit. Recharge starts after the block.',
    skillName: 'Bulwark',
    skillDesc: 'Slam a forward shockwave (4 damage) and raise a forward bullet barrier for 3 s (5 s Fortress). When it collapses it blasts forward for 8 damage. 7 s recovery.',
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
      { slot: 'a', name: 'Fortress', benefit: 'Barrier lasts +2 s', downside: 'Turn speed limited while active' },
      { slot: 'b', name: 'Breach', benefit: 'Two extra pellets', downside: 'Narrower defensive barrier' },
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
    primaryDesc: 'Piercing line shot every 0.45 s. Punishes lined-up targets.',
    passiveName: 'Ambush',
    passiveDesc: 'First shot after a dash deals +50% damage.',
    skillName: 'Phase Veil',
    skillDesc: 'Vanish for 2 s or until firing, then erupt in a 7-damage phase blast that clears nearby bullets. Existing bullets still hurt. 6.5 s recovery.',
    skillCooldown: 6.5,
    coreName: 'Refraction',
    coreDesc: 'Each lance repeats at half strength after 0.2 s for 8 s.',
    ultName: 'Zero Line',
    ultDesc: 'A wide piercing beam follows your aim for 3 s at limited turn speed. Move freely; primary pauses.',
    hull: 4,
    speed: 460,
    dashCd: 1.0,
    fireInterval: 0.45,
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
    passiveDesc: 'Two drones focus the last enemy you hit for 2 s, otherwise the nearest target.',
    skillName: 'Anchor',
    skillDesc: 'Drop an anchor blast at the cursor (5 damage), send drones there for 4 s (6 s Command) with more range and fire rate, then detonate for 6 damage on recall. 6 s recovery.',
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
      { slot: 'b', name: 'Command', benefit: 'Anchor lasts +2 s', downside: 'Drones fire slower while following' },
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
    primaryDesc: 'Slow orbs that burst on impact with a small splash.',
    passiveName: 'Resonance',
    passiveDesc: 'Every third direct hit on one target creates a small splash.',
    skillName: 'Gravity Knot',
    skillDesc: 'Collapse a gravity knot at the cursor that pulls enemies for 2 s (1.5 s Orbit), then implodes for 9 damage and clears bullets. 6.5 s recovery.',
    skillCooldown: 6.5,
    coreName: 'Chain Reaction',
    coreDesc: 'Flux splashes reach one extra nearby target for 8 s.',
    ultName: 'Singularity',
    ultDesc: 'Pull mobs and consume bullets in a marked area for 3 s, then detonate. Bosses take sustained damage plus the blast.',
    hull: 5,
    speed: 405,
    dashCd: 1.1,
    fireInterval: 0.36,
    specs: [
      { slot: 'a', name: 'Orbit', benefit: 'Pull radius +30%', downside: 'Pull duration −0.5 s' },
      { slot: 'b', name: 'Collapse', benefit: 'Stronger orb splash', downside: 'Smaller splash radius' },
    ],
    blurb: 'Bends the swarm to your will, then pops it all at once.',
  },
};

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
