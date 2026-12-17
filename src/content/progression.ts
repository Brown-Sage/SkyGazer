import type { ShipId } from './ships';

/** Career payout constants (credits). */
export const PAYOUT = {
  careerClear: 120,
  careerBossClear: 200,
  careerReplayClear: 40,
  careerNewStar: 30,
  evolvedBlock: 30,
  evolvedMax: 180,
  dailyComplete: 75,
} as const;

export const SHIP_OFFERS = [
  { ship: 'kestrel', mission: '1-03', price: 200 },
  { ship: 'bastion', mission: '1-04', price: 300 },
  { ship: 'specter', mission: '2-04', price: 400 },
  { ship: 'hive', mission: '3-04', price: 550 },
  { ship: 'eclipse', mission: '4-04', price: 650 },
] as const satisfies readonly { ship: ShipId; mission: string; price: number }[];

export type AugmentId =
  | 'slipstream'
  | 'recycler'
  | 'capacitor'
  | 'hotStart'
  | 'splitEcho'
  | 'deadCalm'
  | 'flywheel'
  | 'frame';

export interface AugmentDef {
  id: AugmentId;
  name: string;
  desc: string;
  cap: number;
  survival: boolean;
  icon: string;
}

export const AUGMENTS: Record<AugmentId, AugmentDef> = {
  slipstream: {
    id: 'slipstream',
    name: 'Slipstream',
    desc: 'Dash leaves a 1 s slowing trail.',
    cap: 1,
    survival: true,
    icon: '≈',
  },
  recycler: {
    id: 'recycler',
    name: 'Recycler',
    desc: 'Every 12th shard repairs 1 hull.',
    cap: 1,
    survival: true,
    icon: '♻',
  },
  capacitor: {
    id: 'capacitor',
    name: 'Capacitor',
    desc: '+10% shard charge per pick.',
    cap: 2,
    survival: false,
    icon: '⚡',
  },
  hotStart: {
    id: 'hotStart',
    name: 'Hot Start',
    desc: '+1 s signature core duration per pick.',
    cap: 2,
    survival: false,
    icon: '✦',
  },
  splitEcho: {
    id: 'splitEcho',
    name: 'Split Echo',
    desc: 'Every fifth primary volley fires one extra half-strength shot. Eclipse duplicates the current orb size at half damage and 70% splash radius without Resonance or Chain Reaction.',
    cap: 1,
    survival: false,
    icon: '⋔',
  },
  deadCalm: {
    id: 'deadCalm',
    name: 'Dead Calm',
    desc: '+0.5 s combo grace per pick.',
    cap: 2,
    survival: true,
    icon: '◷',
  },
  flywheel: {
    id: 'flywheel',
    name: 'Flywheel',
    desc: '−8% skill cooldown per pick.',
    cap: 2,
    survival: false,
    icon: '⚙',
  },
  frame: {
    id: 'frame',
    name: 'Reinforced Frame',
    desc: '+1 maximum and current hull per pick.',
    cap: 2,
    survival: true,
    icon: '⬡',
  },
};

export const AUGMENT_ORDER: AugmentId[] = [
  'slipstream',
  'recycler',
  'capacitor',
  'hotStart',
  'splitEcho',
  'deadCalm',
  'flywheel',
  'frame',
];

export type AugmentCounts = Partial<Record<AugmentId, number>>;

export type DailyModifierId = 'close_orbit' | 'crosswind' | 'double_time';

export interface DailyModifierDef {
  id: DailyModifierId;
  name: string;
  desc: string;
}

export const DAILY_MODIFIERS: Record<DailyModifierId, DailyModifierDef> = {
  close_orbit: {
    id: 'close_orbit',
    name: 'Close Orbit',
    desc: 'A smaller arena. Less room to run, less room to hide.',
  },
  crosswind: {
    id: 'crosswind',
    name: 'Crosswind',
    desc: 'Loose pickups drift on a steady indicated wind.',
  },
  double_time: {
    id: 'double_time',
    name: 'Double Time',
    desc: 'Shorter gaps between hostile spawns.',
  },
};

export const DAILY_MODIFIER_ORDER: DailyModifierId[] = ['close_orbit', 'crosswind', 'double_time'];

export const RULES_VERSION = 2;

/** Curated loan ships for Daily Signal. */
export const DAILY_SHIPS: ShipId[] = ['vanguard', 'kestrel', 'bastion', 'specter', 'hive', 'eclipse'];

/** Career stations with their boss missions. */
export const STATIONS = [
  { n: 1, name: 'RELAY ZERO', sector: 'relay', bossMission: '1-04', clearToUnlock: null as string | null },
  // (station unlock chain: each station requires the previous station's boss mission)
  { n: 2, name: 'GLASS BELT', sector: 'glass', bossMission: '2-04', clearToUnlock: '1-04' },
  { n: 3, name: 'SOLAR FORGE', sector: 'forge', bossMission: '3-04', clearToUnlock: '2-04' },
  { n: 4, name: 'GRAVITY WELL', sector: 'gravity', bossMission: '4-04', clearToUnlock: '3-04' },
  { n: 5, name: 'CROWN ARRAY', sector: 'crown', bossMission: '5-04', clearToUnlock: '4-04' },
] as const;
