import type { BossId, EliteTrait, EnemyKind, SectorId } from './enemies';

export type Lane = 'N' | 'E' | 'S' | 'W';

export interface SpawnEntry {
  kind: EnemyKind;
  elite?: EliteTrait;
  count?: number;
  /** Normalised arena anchor (0..1) to spawn at. Omit for random edge entry. */
  tx?: number;
  ty?: number;
  /** Scatter radius in normalised arena units. */
  spread?: number;
  /** Hunt target. Marked automatically for hunt targets. */
  target?: boolean;
}

export interface FormationDef {
  entries: SpawnEntry[];
  /** Guaranteed drop once this formation is cleared. */
  reward?: 'core' | 'shards';
  /** Extra shards dropped with a 'shards' reward. */
  shardBonus?: number;
}

export interface PulseDef {
  /** Active time (seconds) relative to the stage start. */
  at: number;
  entries: SpawnEntry[];
  /** Raider approach lane (Guard). */
  lane?: Lane;
}

export type Stage =
  | { type: 'sweep'; formations: FormationDef[]; shardMult?: number; gap?: number }
  | { type: 'hold'; duration: number; pulses: PulseDef[] }
  | { type: 'link'; nodes: number; nodeTime: number; pulses: PulseDef[] }
  | { type: 'guard'; duration: number; relayHp: number; pulses: PulseDef[] }
  | { type: 'hunt'; timeLimit: number; targets: SpawnEntry[]; targetGap: number; pulses: PulseDef[] }
  | { type: 'duel'; boss: BossId };

export type FeatDef =
  | { type: 'missHullAtMost'; n: number }
  | { type: 'underTime'; seconds: number }
  | { type: 'clean' }
  | { type: 'ultHits'; n: number }
  | { type: 'combo'; n: number }
  | { type: 'cores'; n: number }
  | { type: 'relayAtLeast'; n: number }
  | { type: 'hitsAtMost'; n: number }
  | { type: 'avoidVents' }
  | { type: 'neverDecoy' }
  | { type: 'bothMirrorsOneCycle' }
  | { type: 'twinKillGap'; seconds: number }
  | { type: 'destroyVents'; n: number };

export interface MissionDef {
  id: string;
  order: number;
  station: number;
  sector: SectorId;
  name: string;
  /** Expected duration shown on briefs. */
  duration: string;
  blurb: string;
  stages: Stage[];
  featA: FeatDef;
  featB: FeatDef;
  isBoss: boolean;
  tutorial?: boolean;
  /** Guaranteed core drops at these mission active-time marks (seconds). */
  scriptedCores?: number[];
}

export function featLabel(f: FeatDef): string {
  switch (f.type) {
    case 'missHullAtMost':
      return `Finish missing at most ${f.n} hull`;
    case 'underTime':
      return `Under ${f.seconds} s`;
    case 'clean':
      return 'Clean — no hull damage';
    case 'ultHits':
      return `Hit ${f.n} enemies with one ULT`;
    case 'combo':
      return `Reach Chain ×${f.n}`;
    case 'cores':
      return `Collect ${f.n} cores`;
    case 'relayAtLeast':
      return `Relay ≥${f.n} integrity`;
    case 'hitsAtMost':
      return `Take ≤${f.n} hits`;
    case 'avoidVents':
      return 'Avoid all vents';
    case 'neverDecoy':
      return 'Never hit a decoy';
    case 'bothMirrorsOneCycle':
      return 'Break both mirrors in one exposure cycle';
    case 'twinKillGap':
      return `Kill both twins within ${f.seconds} s`;
    case 'destroyVents':
      return `Destroy ${f.n} vents`;
  }
}

export function stageLabel(st: Stage): string {
  switch (st.type) {
    case 'sweep':
      return `Sweep ${st.formations.length} formations`;
    case 'hold':
      return `Hold ${st.duration} s`;
    case 'link':
      return `Link ${st.nodes} nodes`;
    case 'guard':
      return `Guard the relay for ${st.duration} s`;
    case 'hunt':
      return `Hunt ${st.targets.length} marked ${st.targets.length === 1 ? 'elite' : 'elites'} in ${st.timeLimit} s`;
    case 'duel':
      return `Duel ${st.boss.toUpperCase()}`;
  }
}

// ---------------------------------------------------------------------------
// Authoring helpers
// ---------------------------------------------------------------------------

const e = (kind: EnemyKind, extra: Partial<SpawnEntry> = {}): SpawnEntry => ({ kind, ...extra });
const c = (kind: EnemyKind, count: number, extra: Partial<SpawnEntry> = {}): SpawnEntry => ({
  kind,
  count,
  ...extra,
});
const at = (t: number, entries: SpawnEntry[], lane?: Lane): PulseDef => ({ at: t, entries, lane });
const f = (entries: SpawnEntry[], reward?: 'core' | 'shards', shardBonus?: number): FormationDef => ({
  entries,
  reward,
  shardBonus,
});

/** Repeat every `every` seconds from `start` while < end. */
function loop(
  start: number,
  end: number,
  every: number,
  make: (i: number, t: number) => PulseDef,
): PulseDef[] {
  const out: PulseDef[] = [];
  let i = 0;
  for (let t = start; t < end; t += every, i++) out.push(make(i, t));
  return out;
}

// ---------------------------------------------------------------------------
// The 20 career missions
// ---------------------------------------------------------------------------

const M = (m: MissionDef): MissionDef => m;

export const MISSIONS: MissionDef[] = [
  // ---------------------------- Station 1 · Relay Zero ----------------------
  M({
    id: '1-01',
    order: 1,
    station: 1,
    sector: 'relay',
    name: 'First Light',
    duration: '3–4 min',
    blurb: 'Bring the first launch bay online. Learn the flight, the core and the ULT.',
    tutorial: true,
    isBoss: false,
    stages: [
      {
        type: 'sweep',
        shardMult: 3,
        formations: [
          f([c('grunt', 3, { tx: 0.5, ty: 0.22, spread: 0.12 })], 'core'),
          // 3 + 4 + 27 shards = 34 shards (102 charge): guaranteed Nova is ready before the final formation.
          f([c('grunt', 4, { tx: 0.5, ty: 0.26, spread: 0.16 })], 'shards', 27),
          // Dense final formation: enough clustered low-health targets for every ULT, including single-line attacks.
          f([c('grunt', 8, { tx: 0.5, ty: 0.3, spread: 0.22 })]),
        ],
      },
    ],
    featA: { type: 'missHullAtMost', n: 1 },
    featB: { type: 'ultHits', n: 5 },
  }),
  M({
    id: '1-02',
    order: 2,
    station: 1,
    sector: 'relay',
    name: 'Open Channel',
    duration: '2–3 min',
    blurb: 'Hold three relay nodes in order while Darters test your lines.',
    isBoss: false,
    stages: [
      {
        type: 'link',
        nodes: 3,
        nodeTime: 4,
        pulses: [
          at(2, [c('grunt', 2)]),
          at(6, [c('grunt', 2), e('darter')]),
          at(11, [c('darter', 2), c('grunt', 2)]),
          at(17, [c('darter', 2)]),
          at(23, [c('grunt', 2), e('darter', { count: 2 })]),
          at(30, [c('grunt', 3)]),
          at(37, [c('darter', 2), c('grunt', 2)]),
          at(46, [c('grunt', 2), c('darter', 2)]),
          at(56, [c('grunt', 3), c('darter', 2)]),
          at(68, [c('grunt', 3)]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 90 },
    featB: { type: 'clean' },
  }),
  M({
    id: '1-03',
    order: 3,
    station: 1,
    sector: 'relay',
    name: 'Safe Harbor',
    duration: '2–3 min',
    blurb: 'Protect a stationary relay for 75 seconds. Raiders come down marked lanes; Shooters deny your lanes.',
    isBoss: false,
    stages: [
      {
        type: 'guard',
        duration: 75,
        relayHp: 6,
        pulses: [
          at(5, [c('grunt', 2)]),
          at(8, [e('raider')], 'N'),
          at(13, [c('grunt', 2), e('darter')]),
          at(16, [e('raider')], 'E'),
          at(20, [e('shooter'), c('grunt', 2)]),
          at(24, [e('raider')], 'S'),
          at(29, [c('darter', 2)]),
          at(32, [e('raider')], 'W'),
          at(36, [e('shooter'), e('darter')]),
          at(40, [e('raider')], 'N'),
          at(44, [c('grunt', 3)]),
          at(48, [e('shooter'), c('grunt', 2)]),
          at(51, [e('raider')], 'E'),
          at(55, [c('darter', 2)]),
          at(59, [e('raider')], 'S'),
          at(62, [e('shooter')]),
          at(65, [e('raider')], 'W'),
          at(69, [e('raider')], 'N'),
          at(70, [c('darter', 2), c('grunt', 2)]),
        ],
      },
    ],
    featA: { type: 'relayAtLeast', n: 6 },
    featB: { type: 'combo', n: 3 },
  }),
  M({
    id: '1-04',
    order: 4,
    station: 1,
    sector: 'relay',
    name: 'Gatekeeper',
    duration: '2–3 min',
    blurb: 'The Warden bars the way to Relay Zero. Break it.',
    isBoss: true,
    stages: [{ type: 'duel', boss: 'warden' }],
    featA: { type: 'underTime', seconds: 120 },
    featB: { type: 'hitsAtMost', n: 2 },
  }),

  // ---------------------------- Station 2 · Glass Belt ----------------------
  M({
    id: '2-01',
    order: 5,
    station: 2,
    sector: 'glass',
    name: 'Broken Ice',
    duration: '3–4 min',
    blurb: 'Drifting ice blocks shots. Tanks split into two minis when destroyed.',
    isBoss: false,
    stages: [
      {
        type: 'sweep',
        formations: [
          f([c('grunt', 3), c('darter', 2)]),
          f([e('tank'), c('grunt', 2)], 'core'),
          f([c('shooter', 2), c('grunt', 3)]),
          f([c('tank', 2)], 'core'),
          f([e('tank'), c('grunt', 4), c('darter', 2)], 'shards', 3),
        ],
      },
    ],
    featA: { type: 'combo', n: 4 },
    featB: { type: 'cores', n: 2 },
  }),
  M({
    id: '2-02',
    order: 6,
    station: 2,
    sector: 'glass',
    name: 'Cold Circuit',
    duration: '3 min',
    blurb: 'Link four nodes in order through the drifting ice. Mirrors shield their open side.',
    isBoss: false,
    stages: [
      {
        type: 'link',
        nodes: 4,
        nodeTime: 4,
        pulses: [
          at(2, [c('darter', 2)]),
          at(7, [c('grunt', 3)]),
          at(12, [e('mirror')]),
          at(18, [c('darter', 2), c('grunt', 2)]),
          at(25, [e('shooter')]),
          at(31, [c('grunt', 3)]),
          at(38, [e('mirror'), e('darter')]),
          at(45, [c('darter', 3)]),
          at(53, [e('shooter'), c('grunt', 2)]),
          at(62, [c('grunt', 3), c('darter', 2)]),
          at(74, [c('darter', 2), e('shooter')]),
          at(88, [c('grunt', 4)]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 110 },
    featB: { type: 'hitsAtMost', n: 1 },
  }),
  M({
    id: '2-03',
    order: 7,
    station: 2,
    sector: 'glass',
    name: 'White Noise',
    duration: '2 min',
    blurb: 'Hunt three marked Shooters in 100 seconds. Support wings keep the pressure on.',
    isBoss: false,
    stages: [
      {
        type: 'hunt',
        timeLimit: 100,
        targetGap: 1.6,
        targets: [
          e('shooter', { tx: 0.22, ty: 0.24, target: true }),
          e('shooter', { tx: 0.78, ty: 0.3, target: true }),
          e('shooter', { tx: 0.5, ty: 0.72, target: true }),
        ],
        pulses: [
          at(3, [c('darter', 2)]),
          at(9, [c('grunt', 3)]),
          at(16, [c('darter', 2), c('grunt', 2)]),
          at(24, [c('grunt', 3)]),
          at(33, [c('darter', 3)]),
          at(42, [c('grunt', 2), c('darter', 2)]),
          at(52, [c('grunt', 4)]),
          at(63, [c('darter', 3)]),
          at(75, [c('grunt', 3)]),
          at(88, [c('grunt', 3)]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 75 },
    featB: { type: 'clean' },
  }),
  M({
    id: '2-04',
    order: 8,
    station: 2,
    sector: 'glass',
    name: 'Refraction',
    duration: '3 min',
    blurb: 'Prism refracts its beams through two mirrors. Break both in one exposure cycle for a long opening.',
    isBoss: true,
    stages: [{ type: 'duel', boss: 'prism' }],
    featA: { type: 'bothMirrorsOneCycle' },
    featB: { type: 'hitsAtMost', n: 2 },
  }),

  // ---------------------------- Station 3 · Solar Forge ---------------------
  M({
    id: '3-01',
    order: 9,
    station: 3,
    sector: 'forge',
    name: 'Ember Run',
    duration: '2–3 min',
    blurb: 'Hold out for 100 seconds while forge vents pulse. Leeches slow you down; the gaps stay safe.',
    isBoss: false,
    stages: [
      {
        type: 'hold',
        duration: 100,
        pulses: [
          at(3, [c('grunt', 3)]),
          at(8, [c('darter', 2), c('grunt', 2)]),
          at(14, [e('leech'), c('grunt', 2)]),
          at(20, [c('grunt', 3, { tx: 0.5, ty: 0.25, spread: 0.16 })]),
          at(26, [e('shooter'), c('darter', 2)]),
          at(33, [c('grunt', 4), e('leech')]),
          at(40, [c('darter', 3)]),
          at(47, [e('shooter'), c('grunt', 3)]),
          at(54, [c('grunt', 3), c('darter', 2)]),
          at(61, [e('leech'), c('grunt', 2)]),
          at(68, [e('shooter'), c('darter', 2)]),
          at(74, [c('grunt', 6, { tx: 0.5, ty: 0.3, spread: 0.18 })]),
          at(81, [c('darter', 3), c('grunt', 2)]),
          at(88, [e('shooter'), e('leech'), c('grunt', 2)]),
          at(94, [c('grunt', 4, { tx: 0.5, ty: 0.68, spread: 0.16 })]),
        ],
      },
    ],
    featA: { type: 'avoidVents' },
    featB: { type: 'combo', n: 5 },
  }),
  M({
    id: '3-02',
    order: 10,
    station: 3,
    sector: 'forge',
    name: 'The Foundry',
    duration: '3 min',
    blurb: 'Guard the relay for 105 seconds against armoured raiders and forge defenders.',
    isBoss: false,
    stages: [
      {
        type: 'guard',
        duration: 105,
        relayHp: 6,
        pulses: [
          at(4, [c('grunt', 3)]),
          at(7, [e('raider', { elite: 'armor' })], 'N'),
          at(13, [c('darter', 2), e('leech')]),
          at(17, [e('raider', { elite: 'armor' })], 'E'),
          at(22, [e('shooter'), c('grunt', 2)]),
          at(27, [e('raider', { elite: 'armor' })], 'W'),
          at(32, [c('grunt', 3), e('leech')]),
          at(37, [e('raider', { elite: 'armor' })], 'S'),
          at(42, [e('shooter'), c('darter', 2)]),
          at(47, [e('raider', { elite: 'armor' })], 'N'),
          at(51, [c('darter', 3), e('leech')]),
          at(56, [e('raider', { elite: 'armor' })], 'E'),
          at(60, [e('shooter'), c('grunt', 3)]),
          at(64, [e('raider', { elite: 'armor' })], 'S'),
          at(69, [c('grunt', 4)]),
          at(72, [e('raider', { elite: 'armor' })], 'W'),
          at(77, [e('shooter'), e('leech'), c('grunt', 2)]),
          at(81, [e('raider', { elite: 'armor' })], 'N'),
          at(86, [c('darter', 3), c('grunt', 2)]),
          at(90, [e('raider', { elite: 'armor' })], 'E'),
          at(95, [e('shooter'), c('grunt', 2)]),
          at(98, [e('raider', { elite: 'armor' })], 'S'),
          at(101, [e('raider', { elite: 'armor' })], 'W'),
          at(102, [c('darter', 2)]),
        ],
      },
    ],
    featA: { type: 'relayAtLeast', n: 5 },
    featB: { type: 'hitsAtMost', n: 2 },
  }),
  M({
    id: '3-03',
    order: 11,
    station: 3,
    sector: 'forge',
    name: 'Burn Notice',
    duration: '2–3 min',
    blurb: 'Hunt four marked Tanks in 120 seconds without getting cooked by the vents.',
    isBoss: false,
    stages: [
      {
        type: 'hunt',
        timeLimit: 120,
        targetGap: 2.4,
        targets: [
          e('tank', { tx: 0.25, ty: 0.28, target: true }),
          e('tank', { tx: 0.74, ty: 0.3, target: true }),
          e('tank', { tx: 0.34, ty: 0.7, target: true }),
          e('tank', { tx: 0.68, ty: 0.68, target: true }),
        ],
        pulses: [
          at(4, [c('grunt', 2), c('darter', 2)]),
          at(11, [e('shooter')]),
          at(19, [c('grunt', 3)]),
          at(27, [e('leech'), c('darter', 2)]),
          at(36, [e('shooter'), c('grunt', 2)]),
          at(46, [c('darter', 3)]),
          at(57, [c('grunt', 3), e('leech')]),
          at(69, [e('shooter'), c('darter', 2)]),
          at(82, [c('grunt', 4)]),
          at(96, [c('darter', 2)]),
          at(110, [c('grunt', 2)]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 95 },
    featB: { type: 'avoidVents' },
  }),
  M({
    id: '3-04',
    order: 12,
    station: 3,
    sector: 'forge',
    name: 'Redline',
    duration: '3 min',
    blurb: 'Crucible opens its armour only after a slam. Shoot its vent nodes to cancel the next pulse.',
    isBoss: true,
    stages: [{ type: 'duel', boss: 'crucible' }],
    featA: { type: 'destroyVents', n: 3 },
    featB: { type: 'underTime', seconds: 150 },
  }),

  // ---------------------------- Station 4 · Gravity Well --------------------
  M({
    id: '4-01',
    order: 13,
    station: 4,
    sector: 'gravity',
    name: 'Dead Air',
    duration: '3 min',
    blurb: 'Link five nodes through gravity currents. Hollow Echoes are mixed into the formations.',
    isBoss: false,
    stages: [
      {
        type: 'link',
        nodes: 5,
        nodeTime: 4,
        pulses: [
          at(2, [c('grunt', 2), c('darter', 2)]),
          at(8, [e('mirror'), c('grunt', 2)]),
          at(15, [c('darter', 3)]),
          at(22, [c('grunt', 3), c('echo', 2)]),
          at(30, [e('shooter'), e('leech')]),
          at(38, [c('darter', 2), c('grunt', 2)]),
          at(47, [e('mirror'), c('grunt', 2)]),
          at(56, [e('shooter'), c('darter', 2)]),
          at(66, [c('grunt', 3), e('leech')]),
          at(78, [e('mirror'), e('shooter')]),
          at(90, [c('darter', 3), c('grunt', 2)]),
          at(104, [c('grunt', 4)]),
          at(120, [c('darter', 2), e('shooter')]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 135 },
    featB: { type: 'hitsAtMost', n: 2 },
  }),
  M({
    id: '4-02',
    order: 14,
    station: 4,
    sector: 'gravity',
    name: 'False Signal',
    duration: '3–4 min',
    blurb: 'Six formations, half of them padded with Echo decoys. Hollow outlines dissolve on your shots — and cost you the clean read.',
    isBoss: false,
    stages: [
      {
        type: 'sweep',
        formations: [
          f([c('grunt', 3), c('echo', 2, { tx: 0.5, ty: 0.45, spread: 0.2 })]),
          f([c('darter', 2), c('grunt', 2), c('echo', 3)]),
          f([e('mirror'), c('grunt', 2), c('echo', 2)], 'core'),
          f([e('shooter'), c('darter', 2), c('grunt', 3, { tx: 0.5, ty: 0.28, spread: 0.14 }), c('echo', 3)]),
          f([e('leech'), e('shooter'), c('grunt', 3), c('echo', 3)]),
          f(
            [
              c('tank', 2, { tx: 0.5, ty: 0.3, spread: 0.12 }),
              c('shooter', 2, { tx: 0.5, ty: 0.3, spread: 0.2 }),
              c('darter', 4, { tx: 0.5, ty: 0.3, spread: 0.24 }),
              c('grunt', 4, { tx: 0.5, ty: 0.3, spread: 0.24 }),
              c('echo', 4, { tx: 0.5, ty: 0.3, spread: 0.26 }),
            ],
            'shards',
            4,
          ),
        ],
      },
    ],
    featA: { type: 'combo', n: 6 },
    featB: { type: 'neverDecoy' },
  }),
  M({
    id: '4-03',
    order: 15,
    station: 4,
    sector: 'gravity',
    name: 'Event Horizon',
    duration: '2–3 min',
    blurb: 'Hold for 125 seconds while pull fields drag you off position. Three cores are seeded through the flight.',
    isBoss: false,
    scriptedCores: [28, 68, 108],
    stages: [
      {
        type: 'hold',
        duration: 125,
        pulses: [
          at(3, [c('grunt', 3)]),
          at(9, [c('darter', 2), e('mirror')]),
          at(16, [c('grunt', 3), e('leech')], ),
          at(23, [e('shooter'), c('darter', 2)]),
          at(29, [c('grunt', 2)]),
          at(36, [c('grunt', 4, { tx: 0.5, ty: 0.3, spread: 0.16 })]),
          at(43, [e('mirror'), e('leech')]),
          at(50, [e('shooter'), c('darter', 3)]),
          at(57, [c('grunt', 3), c('echo', 2)]),
          at(64, [e('mirror'), e('shooter'), c('darter', 2)]),
          at(72, [c('grunt', 5)]),
          at(80, [e('leech'), c('darter', 2)]),
          at(88, [e('shooter'), e('mirror')]),
          at(96, [c('grunt', 3), c('darter', 3)]),
          at(104, [e('leech'), e('shooter')]),
          at(112, [c('grunt', 5)]),
          at(119, [c('darter', 2)]),
        ],
      },
    ],
    featA: { type: 'cores', n: 3 },
    featB: { type: 'clean' },
  }),
  M({
    id: '4-04',
    order: 16,
    station: 4,
    sector: 'gravity',
    name: 'Two Bodies',
    duration: '3–4 min',
    blurb: 'Binary alternates chase and ranged fire. Its warned tether sweeps between both hulls; the survivor accelerates.',
    isBoss: true,
    stages: [{ type: 'duel', boss: 'binary' }],
    featA: { type: 'twinKillGap', seconds: 8 },
    featB: { type: 'hitsAtMost', n: 3 },
  }),

  // ---------------------------- Station 5 · Crown Array ---------------------
  M({
    id: '5-01',
    order: 17,
    station: 5,
    sector: 'crown',
    name: 'Last Convoy',
    duration: '3 min',
    blurb: 'Guard the relay for 135 seconds against mixed raiders while the arena cycles through old hazards.',
    isBoss: false,
    stages: [
      {
        type: 'guard',
        duration: 135,
        relayHp: 6,
        pulses: [
          at(4, [c('grunt', 3)]),
          at(7, [e('raider')], 'N'),
          at(12, [c('darter', 2), c('echo', 2)]),
          at(16, [e('raider', { elite: 'speed' })], 'E'),
          at(21, [e('shooter'), c('grunt', 2)]),
          at(25, [e('raider', { elite: 'armor' })], 'W'),
          at(30, [c('grunt', 3), e('mirror')]),
          at(35, [e('raider', { elite: 'speed' })], 'S'),
          at(40, [e('shooter'), e('leech')]),
          at(44, [e('raider', { elite: 'armor' })], 'N'),
          at(49, [c('grunt', 4)]),
          at(53, [e('raider', { elite: 'speed' })], 'E'),
          at(58, [e('mirror'), c('darter', 2)]),
          at(62, [e('raider', { elite: 'armor' })], 'S'),
          at(67, [e('shooter'), c('grunt', 2)]),
          at(71, [e('raider', { elite: 'speed' })], 'W'),
          at(76, [e('leech'), c('darter', 2)]),
          at(80, [e('raider', { elite: 'armor' })], 'N'),
          at(85, [e('shooter'), e('mirror')]),
          at(89, [e('raider', { elite: 'speed' })], 'E'),
          at(94, [c('grunt', 6, { tx: 0.5, ty: 0.3, spread: 0.16 })]),
          at(98, [e('raider', { elite: 'armor' })], 'S'),
          at(103, [e('shooter'), c('darter', 2)]),
          at(107, [e('raider', { elite: 'speed' })], 'W'),
          at(112, [c('darter', 4, { tx: 0.5, ty: 0.68, spread: 0.18 }), c('echo', 2)]),
          at(116, [e('raider', { elite: 'armor' })], 'N'),
          at(121, [e('shooter'), c('grunt', 3)]),
          at(124, [e('raider')], 'E'),
          at(128, [e('raider')], 'S'),
          at(131, [c('darter', 2)]),
        ],
      },
    ],
    featA: { type: 'relayAtLeast', n: 4 },
    featB: { type: 'combo', n: 6 },
  }),
  M({
    id: '5-02',
    order: 18,
    station: 5,
    sector: 'crown',
    name: 'Severance',
    duration: '3 min',
    blurb: 'Hunt five marked elites in 150 seconds. Each elite shows exactly one trait: armour or speed.',
    isBoss: false,
    stages: [
      {
        type: 'hunt',
        timeLimit: 150,
        targetGap: 2.8,
        targets: [
          e('grunt', { elite: 'armor', tx: 0.2, ty: 0.25, target: true }),
          e('darter', { elite: 'speed', tx: 0.8, ty: 0.28, target: true }),
          e('shooter', { elite: 'armor', tx: 0.24, ty: 0.72, target: true }),
          e('tank', { elite: 'speed', tx: 0.76, ty: 0.7, target: true }),
          e('mirror', { elite: 'speed', tx: 0.5, ty: 0.26, target: true }),
        ],
        pulses: [
          at(4, [c('grunt', 3)]),
          at(11, [c('darter', 2), c('echo', 2)]),
          at(19, [e('mirror'), c('grunt', 2)]),
          at(28, [e('shooter'), e('leech')]),
          at(38, [c('grunt', 4)]),
          at(49, [c('darter', 3), c('echo', 2)]),
          at(61, [e('shooter'), e('mirror')]),
          at(74, [c('grunt', 3), e('leech')]),
          at(88, [e('shooter'), c('darter', 2)]),
          at(103, [c('grunt', 4)]),
          at(119, [c('darter', 3)]),
          at(135, [c('grunt', 2)]),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 120 },
    featB: { type: 'hitsAtMost', n: 2 },
  }),
  M({
    id: '5-03',
    order: 19,
    station: 5,
    sector: 'crown',
    name: 'Reconnect',
    duration: '4–5 min',
    blurb: 'Link six nodes to reopen the array, then sweep three heavy formations to hold it.',
    isBoss: false,
    stages: [
      {
        type: 'link',
        nodes: 6,
        nodeTime: 4,
        pulses: [
          at(2, [c('grunt', 2), c('darter', 2)]),
          at(8, [e('mirror'), c('grunt', 2)]),
          at(15, [c('darter', 3)]),
          at(22, [e('shooter'), e('leech')]),
          at(30, [c('grunt', 3), c('echo', 2)]),
          at(38, [e('mirror'), c('darter', 2)]),
          at(47, [e('shooter'), c('grunt', 3)]),
          at(56, [e('leech'), c('darter', 2)]),
          at(66, [c('grunt', 4)]),
          at(77, [e('shooter'), e('mirror')]),
          at(89, [c('darter', 3), c('grunt', 2)]),
          at(102, [c('grunt', 4), c('echo', 2)]),
          at(116, [e('shooter'), e('leech')]),
          at(130, [c('darter', 3)]),
        ],
      },
      {
        type: 'sweep',
        formations: [
          f([c('grunt', 4), c('darter', 3), e('mirror')]),
          f([e('tank'), e('shooter', { count: 2 }), c('darter', 2), c('echo', 2)], 'core'),
          f(
            [
              c('tank', 2, { tx: 0.5, ty: 0.3, spread: 0.12 }),
              c('shooter', 3, { tx: 0.5, ty: 0.3, spread: 0.2 }),
              c('darter', 4, { tx: 0.5, ty: 0.3, spread: 0.24 }),
              c('grunt', 6, { tx: 0.5, ty: 0.3, spread: 0.24 }),
            ],
            'shards',
            5,
          ),
        ],
      },
    ],
    featA: { type: 'underTime', seconds: 180 },
    featB: { type: 'combo', n: 7 },
  }),
  M({
    id: '5-04',
    order: 20,
    station: 5,
    sector: 'crown',
    name: 'Silence the Choir',
    duration: '4–5 min',
    blurb: 'The defense network itself. Silence the Choir and bring the whole array online.',
    isBoss: true,
    stages: [{ type: 'duel', boss: 'choir' }],
    featA: { type: 'underTime', seconds: 210 },
    featB: { type: 'hitsAtMost', n: 3 },
  }),
];

export const MISSION_MAP: Record<string, MissionDef> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));

export function missionById(id: string): MissionDef | undefined {
  return MISSION_MAP[id];
}

export function nextMissionId(cleared: Record<string, boolean>): string | null {
  for (const m of MISSIONS) if (!cleared[m.id]) return m.id;
  return null;
}
