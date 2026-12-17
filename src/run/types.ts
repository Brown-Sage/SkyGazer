import type { BossId, EnemyKind, EliteTrait, SectorId } from '../content/enemies';
import type { AugmentCounts, AugmentId, DailyModifierId } from '../content/progression';
import type { Lane, MissionDef, SpawnEntry, Stage } from '../content/missions';
import type { ShipId, SpecSlot } from '../content/ships';

export type ModeId = 'classic' | 'evolved' | 'career' | 'freestyle' | 'bossrush' | 'daily';
export type FreestylePreset = 'range' | 'swarm' | 'bosslab' | 'custom';
export type Scenario = 'waves' | 'mission' | 'range' | 'bosslab' | 'bossrush' | 'daily';

export interface FreestyleSetup {
  preset: FreestylePreset;
  arena: SectorId;
  ship: ShipId;
  refit: [number, number, number];
  roster: EnemyKind[];
  startingWave: number;
  length: '1' | '3' | '5' | '10' | 'endless';
  density: number;
  enemySpeed: number;
  hullDamage: boolean;
  cooldowns: 'normal' | 'instant';
  ult: 'normal' | 'infinite';
  coreDrops: boolean;
  seed: string;
  boss: BossId;
  bossPhase: 1 | 2 | 3;
}

export interface ResolvedStats {
  shipId: ShipId;
  paintId: string;
  shipColor: number;
  primaryColor: number;
  accent: number;
  /** Mastery trail unlocked by clearing 3 different Career missions in this hull. */
  trail: boolean;
  hull: number;
  speed: number;
  dashCd: number;
  fireInterval: number;
  skillCooldown: number;
  shardCharge: number;
  coreDuration: number;
  fireRateBonus: number;
  cooldownReduction: number;
  spec: SpecSlot;
  /** Total purchased refit ranks used by this launch. */
  refitRanks: { drive: number; systems: number; reactor: number };
}

export interface LaunchSnapshot {
  runId: string;
  rulesVersion: number;
  mode: ModeId;
  scenario: Scenario;
  /** Short human label, e.g. "Career · 1-01 First Light". */
  modeLabel: string;
  variant: string;
  seedText: string;
  seed: number;
  encounterSeed: number;
  lootSeed: number;
  draftSeed: number;
  shipId: ShipId;
  /** True when the ship/refits are loaned (not owned by the profile). */
  borrowedShip: boolean;
  stats: ResolvedStats;
  eligibility: {
    credits: boolean;
    career: boolean;
    records: boolean;
    log: boolean;
    archive: boolean;
  };
  sector: SectorId;
  /** 'fixed' = logical 1600x900 playfield scaled to fit; 'screen' = Classic viewport behaviour. */
  arena: 'fixed' | 'screen';
  hazard: 'none' | 'ice' | 'vents' | 'gravity' | 'cycle';
  // Mission / daily / boss-lab data
  missionId?: string;
  missionName?: string;
  missionBlurb?: string;
  stages?: Stage[];
  tutorial?: boolean;
  scriptedCores?: number[];
  waves?: WavePlan[];
  // Boss rush
  bossRush?: { bosses: BossId[] };
  // Daily signal
  daily?: {
    date: string;
    dateKey: string;
    modifier: DailyModifierId;
    boss: BossId;
    shipId: ShipId;
    seed: number;
  };
  // Freestyle / test flight
  freestyle?: FreestylePlan;
  isTestFlight?: boolean;
  returnTo?: 'hangar';
  bossLab?: { boss: BossId; phase: 1 | 2 | 3 };
  // Modifiers / rules
  modifiers: { closeOrbit: boolean; crosswind: boolean; doubleTime: boolean };
  augmentDraftEvery: number; // 0 = none
  startAugments: AugmentCounts;
  startCharge: number;
  hullDamage: boolean;
  cooldownMode: 'normal' | 'instant';
  ultMode: 'normal' | 'infinite';
  coreDrops: boolean;
}

export interface FreestylePlan {
  preset: FreestylePreset;
  arena: SectorId;
  shipId: ShipId;
  tempRefit: [number, number, number];
  roster: EnemyKind[];
  startingWave: number;
  length: '1' | '3' | '5' | '10' | 'endless';
  density: number;
  enemySpeed: number;
  hullDamage: boolean;
  cooldowns: 'normal' | 'instant';
  ult: 'normal' | 'infinite';
  coreDrops: boolean;
  seedText: string;
  boss: BossId;
  bossPhase: 1 | 2 | 3;
}

/** A generated support wave (Evolved, Daily, Freestyle waves). */
export interface WavePlan {
  wave: number;
  kind: 'normal' | 'boss';
  boss?: BossId;
  bossPhase?: 1 | 2 | 3;
  /** Wave budget points (normal waves). */
  budget: number;
  density: number;
  speedMul: number;
  hpMul: number;
  roster: EnemyKind[];
  /** Elite chance 0..1 for generated enemies. */
  eliteChance: number;
  shardMult: number;
  /** Named special wave (daily curated etc.). */
  title?: string;
}

export type TerminalReason = 'complete' | 'death' | 'relay' | 'timeout' | 'quit';

export interface FinalFacts {
  runId: string;
  mode: ModeId;
  scenario: Scenario;
  variant: string;
  success: boolean;
  terminal: TerminalReason;
  causeLabel: string;
  score: number;
  waveCleared: number;
  waveReached: number;
  kills: number;
  activeTime: number;
  comboMax: number;
  hullLostTotal: number;
  hitsTaken: number;
  coresCollected: number;
  ultsCast: number;
  ultMaxHits: number;
  relayMin: number;
  relayMax: number;
  ventsHit: number;
  decoyHits: number;
  mirrorsBrokenOneCycle: boolean;
  ventsDestroyed: number;
  twinKillGap: number | null;
  augments: AugmentCounts;
  shipId: ShipId;
  stageResults: Array<{ label: string; done: boolean; detail?: string }>;
  /** Optional feat evidence evaluated inside the run (only meaningful on success). */
  featA: boolean;
  featB: boolean;
  featNotes: { a?: string; b?: string };
  /** Archive ids encountered during the flight (enemies + bosses). */
  archiveSeen: string[];
  missionId?: string;
  sector: SectorId;
  daily?: {
    date: string;
    dateKey: string;
    modifier: DailyModifierId;
    boss: BossId;
    shipId: ShipId;
    seed: number;
  };
  damageBy: Record<string, number>;
  rangeStats?: { dps: number; hits: number; ttk: number | null };
  bossSplits?: number[];
  bossRushCleared?: boolean;
  blocksCleared?: number;
  provisionalCredits?: number;
}

export interface FeatResult {
  label: string;
  earned: boolean;
  detail: string;
}

export interface GrantLine {
  label: string;
  amount?: number;
  kind: 'credits' | 'stars' | 'unlock' | 'paint' | 'record' | 'note';
}

export interface RecordResult {
  label: string;
  value: string;
  isNewBest: boolean;
}

export interface SettledResult {
  runId: string;
  mode: ModeId;
  scenario: Scenario;
  success: boolean;
  title: string;
  reason: string;
  subtitle: string;
  facts: FinalFacts;
  feats: FeatResult[];
  objectiveLines: Array<{ label: string; done: boolean; detail?: string }>;
  grants: GrantLine[];
  creditsTotal: number;
  starsEarned: number;
  records: RecordResult[];
  unlocks: string[];
  primaryAction: 'next' | 'retry' | 'adjust';
  nextMissionId: string | null;
  nextUnlockText: string | null;
  viewBuild: { shipName: string; refit: string; spec: string; augments: string; note: string };
  alreadySettled: boolean;
}

/** Runtime spawn request (derived from content SpawnEntry). */
export interface RuntimeSpawn {
  kind: EnemyKind;
  elite?: EliteTrait | null;
  tx?: number;
  ty?: number;
  spread?: number;
  target?: boolean;
  lane?: Lane;
}

export interface RunSummary {
  id: string;
  mode: ModeId;
  variant: string;
  label: string;
  shipId: ShipId;
  score: number;
  timeSec: number;
  cause: string;
  outcome: 'success' | 'fail';
  wave: number;
  dateISO: string;
}

export type BossRushGate = { index: number; total: number };

/** One choice shown on the Evolved augment draft overlay. */
export interface DraftOptionView {
  id: string;
  kind: 'augment' | 'repair' | 'charge';
  name: string;
  desc: string;
  icon: string;
  /** Current stacks before picking (augments only). */
  count?: number;
  cap?: number;
}

export type { AugmentId, MissionDef, SpawnEntry };
