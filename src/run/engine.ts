import { Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import type { AudioEngine } from '../audio';
import { Background } from '../background';
import {
  AUGMENT_ORDER,
  AUGMENTS,
  DAILY_MODIFIERS,
  PAYOUT,
  type AugmentId,
} from '../content/progression';
import {
  ARCHIVE,
  BOSS_ORDER,
  BOSSES,
  ENEMY_DEFS,
  NORMAL_ENEMY_KINDS,
  SECTORS,
  type BossId,
  type EliteTrait,
  type EnemyKind,
  type SectorId,
} from '../content/enemies';
import {
  MISSIONS,
  MISSION_MAP,
  featLabel,
  stageLabel,
  type FeatDef,
  type FormationDef,
  type Lane,
  type MissionDef,
  type PulseDef,
  type SpawnEntry,
  type Stage,
} from '../content/missions';
import { SHIPS, type ShipId } from '../content/ships';
import { FX } from '../fx';
import { hashString, Rng } from '../rng';
import { waveCountForLength } from './planner';
import type { GameTextures } from '../textures';
import type { DraftOptionView } from './types';
import type {
  FinalFacts,
  LaunchSnapshot,
  ResolvedStats,
  TerminalReason,
  WavePlan,
} from './types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const STEP = 1 / 60;
const TAU = Math.PI * 2;
const WORLD_W = 1600;
const WORLD_H = 900;

const PLAYER_RADIUS = 12;
const HIT_R = 9;
const DASH_TIME = 0.14;
const DASH_SPEED = 1500;
const HIT_IFRAMES = 1.15;
const COMBO_WINDOW = 3.0;
const NOVA_MAX = 100;
const SHARD_NOVA = 3;
const BULLET_SPEED = 980;
const MAX_ENEMIES = 65;
const MAX_ENEMY_BULLETS = 300;
const MAX_PICKUPS = 220;
const MAX_PLAYER_BULLETS = 260;

const COLORS = {
  cyan: 0x5df2ff,
  pink: 0xff3d8b,
  violet: 0xb06bff,
  amber: 0xffc14d,
  mint: 0x39f5b3,
  orange: 0xff6a3d,
  white: 0xffffff,
  ice: 0x8fe6ff,
  gold: 0xffe8a8,
};

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const lerpAngle = (from: number, to: number, maxStep: number): number => {
  const d = angleDiff(to, from);
  if (Math.abs(d) <= maxStep) return to;
  return from + Math.sign(d) * maxStep;
};
const angleDiff = (a: number, b: number): number => {
  let d = (a - b + Math.PI) % TAU;
  if (d < 0) d += TAU;
  return d - Math.PI;
};
const fmtClock = (sec: number): string => {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};
const pointSegDist = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): { d: number; cx: number; cy: number } => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0.0001 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
  t = clamp(t, 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  return { d: Math.hypot(px - cx, py - cy), cx, cy };
};

// ---------------------------------------------------------------------------
// Public view types
// ---------------------------------------------------------------------------
export type RunPhase = 'active' | 'draft' | 'gate' | 'finishing' | 'ended';
export type DmgSource = 'primary' | 'drone' | 'skill' | 'core' | 'ult' | 'splash' | 'ribbon' | 'assist';

export interface DamageCtx {
  source: DmgSource;
  castId?: number;
  cause?: string;
  noResonance?: boolean;
}

export interface RunOptions {
  hints: boolean;
  fireToggle: boolean;
  shake: number;
  reduceFlashes: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  fxDensity: number;
}

export interface FrameInput {
  /** Pointer position relative to the canvas (CSS pixels). */
  mx: number;
  my: number;
  moveX: number;
  moveY: number;
  fireDown: boolean;
  firePressed: boolean;
  dashPressed: boolean;
  skillPressed: boolean;
  ultPressed: boolean;
  /** Classic accepts Q as the second Nova key; this is Q's edge. */
  secondaryUltPressed: boolean;
}

export interface BossBarView {
  name: string;
  hp: number;
  maxHp: number;
  enraged: boolean;
  exposed: boolean;
  tag?: string;
}

export interface RunEvent {
  type: 'toast' | 'banner' | 'flash';
  text?: string;
  tone?: 'cyan' | 'mint' | 'pink' | 'amber' | 'violet';
  ms?: number;
  main?: string;
  sub?: string;
  kind?: 'normal' | 'boss' | 'stage' | 'draft' | 'hurt' | 'nova' | 'heal';
}

export interface HudView {
  classic: boolean;
  active: boolean;
  score: number;
  wave: number;
  waveLabel: string;
  hp: number;
  maxHp: number;
  platingReady: boolean;
  platingRatio: number;
  combo: number;
  comboRatio: number;
  nova: number;
  dashRatio: number;
  objectiveTitle: string;
  objectiveDetail: string;
  objectiveProgress: number;
  objectiveTimer: string;
  bosses: BossBarView[];
  relayHp: number;
  relayMax: number;
  relayVisible: boolean;
  shipName: string;
  skillName: string;
  ultName: string;
  coreName: string;
  skillCooldown: number;
  skillRatio: number;
  skillReady: boolean;
  skillActive: boolean;
  skillActiveRemaining: number;
  skillRelease: boolean;
  ultimateReady: boolean;
  coreActive: boolean;
  coreTimer: number;
  coreDuration: number;
  augments: Array<{ id: AugmentId; count: number }>;
  range: { dps: number; hits: number; ttk: number | null } | null;
  hint: string | null;
  hintKey: string;
  draft: DraftOptionView[] | null;
  gate: GateView | null;
  provisionalCredits: number;
  activeTime: number;
  kills: number;
  bossRush: boolean;
  bossSplits: number[];
  isDuel: boolean;
  chargeReadyNotified: boolean;
  invulnerable: boolean;
}

export interface GateView {
  bossName: string;
  bossSubtitle: string;
  index: number;
  total: number;
  splits: number[];
}

// ---------------------------------------------------------------------------
// Internal pools
// ---------------------------------------------------------------------------
interface PBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  dmg: number;
  pierce: number;
  hitUids: number[];
  forked: boolean;
  fork: boolean;
  forkDmg: number;
  splashR: number;
  splashDmg: number;
  chain: boolean;
  mark: boolean;
  orbHeavy: boolean;
  bonusShot: boolean;
  ringSprite: Sprite | null;
  source: DmgSource;
  castId: number;
  color: number;
  scaleX: number;
  scaleY: number;
  tex: 'bullet' | 'orb';
  sprite: Sprite;
}

interface EBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: number;
  sprite: Sprite;
}

interface PickupRec {
  active: boolean;
  kind: 'shard' | 'health' | 'core';
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  t: number;
  age: number;
  baseScale: number;
  spin: number;
  warned: boolean;
  sprite: Sprite;
}

interface EnemyRec {
  uid: number;
  active: boolean;
  kind: EnemyKind;
  bossId: BossId | null;
  elite: EliteTrait | null;
  mini: boolean;
  required: boolean;
  targeted: boolean;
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
  entered: boolean;
  enraged: boolean;
  exposed: boolean;
  damageMul: number;
  attackTimer: number;
  attackIndex: number;
  spiralTimer: number;
  spiralAngle: number;
  summonTimer: number;
  // Extended behavior fields
  guardRaider: boolean;
  lane: Lane | null;
  leechState: number; // 0 ready, 2 tethered, 3 recovering
  leechTimer: number;
  resHits: number;
  speedMul: number;
  hpMul: number;
  slowT: number;
  /** Creation time (activeTime) for time-limited decoys like Echo. */
  bornAt: number;
  // Boss state machine fields
  bState: number;
  bTimer: number;
  bPhase: number;
  bTelegraph: number;
  bAngle: number;
  bCount: number;
  bAux: number;
  bFlag: boolean;
  bTag: string;
  bRole: number;
  bSwitch: number;
  bPattern: number;
  bSafe: number;
  bPartsDone: number;
  bCycleBroken: boolean;
  aiX: number;
  aiY: number;
  aiA: number;
  aiB: number;
  aiT: number;
}

interface PartRec {
  active: boolean;
  uid: number;
  type: 'mirror' | 'vent' | 'emitter';
  owner: BossId;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  flash: number;
  t: number;
  angle: number;
  sprite: Sprite;
}

interface RibbonRec {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  tick: number;
  color: number;
  width: number;
  dmg: number;
  slow: boolean;
}

interface DroneRec {
  active: boolean;
  assault: boolean;
  temp: boolean;
  x: number;
  y: number;
  fireTimer: number;
  phase: number;
}

interface IceRec {
  active: boolean;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  temp: boolean;
  sprite: Sprite;
}

interface VentRec {
  active: boolean;
  x: number;
  y: number;
  r: number;
  timer: number;
  cycle: number;
  state: number; // 0 idle, 1 warn, 2 pulse
  temp: boolean;
}

interface PullRec {
  active: boolean;
  x: number;
  y: number;
  r: number;
  timer: number;
  state: number; // 0 idle, 1 warn, 2 active
  activeDur: number;
  temp: boolean;
}

interface LinkNode {
  x: number;
  y: number;
  progress: number;
  done: boolean;
}

interface SpawnOrder {
  kind: EnemyKind;
  delay: number;
  hpMul?: number;
  speedMul?: number;
  elite?: EliteTrait | null;
  mini?: boolean;
  tx?: number;
  ty?: number;
  spread?: number;
  required?: boolean;
  lane?: Lane | null;
  boss?: BossId;
  bossPhase?: 1 | 2 | 3;
  bossHpMul?: number;
  guardRaider?: boolean;
  targeted?: boolean;
}

interface PendingSweep {
  x: number;
  y: number;
  angle: number;
  dist: number;
  hitUids: number[];
  castId: number;
  speed: number;
  maxDist: number;
  dmg: number;
}

interface DelayedShot {
  t: number;
  x: number;
  y: number;
  angle: number;
  dmg: number;
  pierce: number;
  fork: boolean;
  forkDmg: number;
  color: number;
  life: number;
  speed: number;
  r: number;
  castId: number;
  source: DmgSource;
}

type SkillKind = 'starbreaker' | 'flashwire' | 'siegeram' | 'deathmark' | 'arcfoundry' | 'binarycrush';
type SkillCastPhase = 'delay' | 'active' | 'releasing';

interface SkillCastState {
  id: number;
  owner: ShipId;
  kind: SkillKind;
  phase: SkillCastPhase;
  elapsed: number;
  duration: number;
  hitUids: Set<number>;
  hitParts: Set<number>;
  x: number;
  y: number;
  ex: number;
  ey: number;
  angle: number;
  tick: number;
  value: number;
  value2: number;
  targetEnemy: EnemyRec | null;
  targetPart: PartRec | null;
  targetUid: number;
  targetPartUid: number;
  lastX: number;
  lastY: number;
}

interface SkillShard {
  active: boolean;
  x: number;
  y: number;
  tx: number;
  ty: number;
  angle: number;
  speed: number;
  life: number;
  trailTimer: number;
  targetEnemy: EnemyRec | null;
  targetPart: PartRec | null;
  targetUid: number;
  targetPartUid: number;
}

type SkillVisualKind = 'slash' | 'xcut' | 'arc' | 'diamond' | 'triCollapse';

interface SkillVisual {
  kind: SkillVisualKind;
  x: number;
  y: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  angle: number;
  life: number;
  maxLife: number;
  color: number;
  width: number;
}

// ---------------------------------------------------------------------------
// Run controller / engine
// ---------------------------------------------------------------------------
export class Run {
  readonly snapshot: LaunchSnapshot;
  readonly stats: ResolvedStats;
  readonly textures: GameTextures;
  private readonly audio: AudioEngine;
  private readonly bg: Background;
  private readonly fx: FX;
  readonly world = new Container();
  private readonly groundG = new Graphics();
  private readonly skillDecoG = new Graphics();
  private readonly pickupLayer = new Container();
  private readonly hazardLayer = new Container();
  private readonly enemyLayer = new Container();
  private readonly playerLayer = new Container();
  private readonly bulletLayer = new Container();
  private readonly enemyBulletLayer = new Container();
  private readonly ringLayer = new Container();
  private readonly warnG = new Graphics();
  private readonly playerSprite: Sprite;
  private readonly playerAura: Sprite;
  private readonly decoySprite: Sprite;

  options: RunOptions;
  phase: RunPhase = 'active';
  events: RunEvent[] = [];
  hud: HudView;
  finalFacts: FinalFacts | null = null;

  // layout / view
  private screenW = 1280;
  private screenH = 720;
  private w = 1280;
  private h = 720;
  private scale = 1;
  private offX = 0;
  private offY = 0;
  private bx0 = 0;
  private by0 = 0;
  private bx1 = 1280;
  private by1 = 720;
  private readonly classic: boolean;

  // rng streams
  private encounterSeed: number;
  private encRng: Rng;
  private lootRng: Rng;
  private draftRng: Rng;

  // pools
  private bullets: PBullet[] = [];
  private freeBullets: PBullet[] = [];
  private enemyBullets: EBullet[] = [];
  private freeEnemyBullets: EBullet[] = [];
  private enemies: EnemyRec[] = [];
  private freeEnemies: EnemyRec[] = [];
  private pickups: PickupRec[] = [];
  private freePickups: PickupRec[] = [];
  private parts: PartRec[] = [];
  private freeParts: PartRec[] = [];
  private ribbons: RibbonRec[] = [];
  private drones: DroneRec[] = [];
  private ice: IceRec[] = [];
  private vents: VentRec[] = [];
  private pulls: PullRec[] = [];
  private nextUid = 1;

  // player
  private px = 0;
  private py = 0;
  private pvx = 0;
  private pvy = 0;
  private aim = -Math.PI / 2;
  private hp = 5;
  private maxHp = 5;
  private iframes = 0;
  private playerAlive = true;
  private fireCooldown = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashBuffer = 0;
  /** One-shot edges are latched until a fixed simulation step actually consumes them. */
  private pendingDashPressed = false;
  private pendingSkillPressed = false;
  private pendingUltPressed = false;
  private pendingSecondaryUltPressed = false;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashHitUids = new Set<number>();
  private veilBurstPending = false;
  private charge = 0;
  private skillCooldown = 0;
  private coreTimer = 0;
  private coreDuration = 8;
  private coreWarned = false;
  private fireArmed = true;
  private fireToggle = false;
  private fireWasDown = false;
  private prevAbilityArmed = true;
  private platingReady = false;
  private platTimer = 15;
  private thrustAcc = 0;
  private trailAcc = 0;
  private volleyCount = 0;
  private ambushReady = false;
  private shardsCollected = 0;
  private slowMul = 1;
  private hoverTime = 0;
  private dashStartX = 0;
  private dashStartY = 0;
  private dashRibbonPending = false;
  private veilArmed = true;
  private hiveFocusUid = 0;
  private hiveFocusTimer = 0;
  private attackAnimTimer = 0;

  // ship-specific player effects
  private veilTimer = 0;
  private barrierTimer = 0;
  private barrierAngle = 0;
  private barrierHalf = 64;
  private anchorTimer = 0;
  private anchorX = 0;
  private anchorY = 0;
  private knotTimer = 0;
  private knotX = 0;
  private knotY = 0;
  private domeActive = false;
  private domeX = 0;
  private domeY = 0;
  private domeTimer = 0;
  private domePulse = 0;
  private domeRadius = 150;
  private zeroActive = false;
  private zeroTimer = 0;
  private zeroAngle = 0;
  private zeroTick = 0;
  private singActive = false;
  private singX = 0;
  private singY = 0;
  private singTimer = 0;
  private singTick = 0;
  private singRadius = 190;
  private cloudburstTimer = 0;
  private skyActive = false;
  private skyTimer = 0;
  private skyX = 0;
  private skyY = 0;
  private skyAngle = 0;
  private skySweeps: PendingSweep[] = [];
  private delayedShots: DelayedShot[] = [];
  private decoy = { active: false, x: 0, y: 0, life: 0 };
  private ultCastId = 0;
  private ultHitsCurrent = new Set<number>();
  private novaReadyNotified = false;
  private chargeReadyNotified = false;
  private skillReadyNotified = true;
  private skillCast: SkillCastState | null = null;
  private skillCastSeq = 0;
  private skillMissTimer = 0;
  private skillMissX = 0;
  private skillMissY = 0;
  private skillShards: SkillShard[] = [];
  private skillVisuals: SkillVisual[] = [];
  private siegePlates = 0;
  private starBudget = new Map<number, number>();

  // run aggregates
  private score = 0;
  private kills = 0;
  private wave = 0;
  private waveReached = 0;
  private waveCleared = 0;
  private comboTimer = 0;
  private comboStreak = 0;
  private comboMult = 1;
  private comboMax = 1;
  private activeTime = 0;
  private runTime = 0;
  private hitstop = 0;
  private simAcc = 0;
  private slowTimer = 0;
  private shake = 0;
  private finishTimer = 0;
  private finishSuccess = false;

  // aggregate stats for feats/records
  private hullLostTotal = 0;
  private hitsTaken = 0;
  private coresCollected = 0;
  private ultsCast = 0;
  private ultMaxHits = 0;
  private relayMin = 99;
  private ventsHit = 0;
  private decoyHits = 0;
  private mirrorsBrokenOneCycle = false;
  private ventsDestroyed = 0;
  private twinKillGap: number | null = null;
  private firstTwinDeathTime: number | null = null;
  private augments: Partial<Record<AugmentId, number>> = {};
  private archiveSeen = new Set<string>();
  private damageBy: Record<string, number> = {};
  private blocksCleared = 0;
  private bossSplits: number[] = [];
  private bossRushCleared = false;
  private rangeStats: { dps: number; hits: number; ttk: number | null } | null = null;
  private dmgLog: Array<{ t: number; dmg: number }> = [];
  private rangeFirstHitAt: number | null = null;
  private rangeResetAt = 0;
  private rangeHits = 0;
  private dummyDamageStart: number | null = null;
  private dummySpawnAt = 0;
  private dummyRespawn = 0;
  private dummyLastTtk: number | null = null;
  private stageResults: Array<{ label: string; done: boolean; detail?: string }> = [];
  private currentStageResultLabel = '';
  private finishCause = '';
  private finishTerminal: TerminalReason = 'death';

  // wave director state
  private waveActive = false;
  private spawnQueue: SpawnOrder[] = [];
  private intermission = 0;
  private waveTotal = 0; // 0 = endless
  private waveStartNumber = 1;
  private wavePlanOverride: WavePlan[] | null = null;
  private bossWaveActive = false;
  private pendingDraftCheck = false;
  private waveHpMul = 1;
  private waveSpeedMul = 1;
  private waveEliteChance = 0;
  private curPlan: WavePlan | null = null;
  private lastDraftWave = 0;

  // mission director state
  private mission: MissionDef | null = null;
  private stageIndex = 0;
  private stageTime = 0;
  private stagePhase: 'idle' | 'running' | 'gap' = 'idle';
  private stageDelay = 0;
  private stageComplete = false;
  private pulsesFired: boolean[] = [];
  private pulseList: PulseDef[] = [];
  private formationIndex = 0;
  private formationActive = false;
  private formationGap = 0;
  private formationPending: SpawnOrder[] = [];
  private formationEntriesCount = 0;
  private formationClearedPending = false;
  private currentFormation: FormationDef | null = null;
  private huntSpawned: boolean[] = [];
  private huntTargetsTotal = 0;
  private huntTimeLimit = 0;
  private linkNodes: LinkNode[] = [];
  private linkNodeTime = 4;
  private holdDuration = 0;
  private relayX = 0;
  private relayY = 0;
  private relayHp = 0;
  private relayMax = 0;
  private relayVisible = false;
  private raiderHint = false;

  // boss rush
  private bossIndex = 0;
  private bossList: BossId[] = [];
  private bossSplitStart = 0;
  private gateIndex = 0;
  private bossFightLive = false;
  private gate: GateView | null = null;
  private tetherState = 0;
  private tetherTimer = 0;
  private tetherAngle = 0;
  private tetherCd = 3.5;
  private choirEmitterRespawn = 0;
  private huntSpawnedCount = 0;
  private huntKilled = 0;

  // draft
  private draftOptions: DraftOptionView[] | null = null;
  private draftSerial = 0;

  // hazards
  private hazardKind: 'none' | 'ice' | 'vents' | 'gravity' | 'cycle' = 'none';
  private hazardRng: Rng;
  private pullSpawnTimer = 2.5;
  private crownIndex = 0;
  private crownTimer = 0;
  private bossEnergyTimer = 4.5;
  private coreSpawnTimer = 15;
  private scriptedCoreIdx = 0;
  private tutorial = false;
  private hintsEnabled = true;
  private hintKey = '';
  private hintText: string | null = null;
  private hintQueueDone = 0;
  private tutMoved = 0;
  private tutShots = 0;
  private tutDashed = false;
  private tutCoreShown = false;
  private tutCoreCollected = false;
  private tutUltShown = false;
  private dashHintShown = false;
  private tutorialFinalFormationHint = false;

  // extra runtime state
  private domeCastId = 0;
  private zeroCastId = 0;
  private singCastId = 0;
  private skyCastId = 0;
  private cloudCastId = 0;
  private tethered = false;
  private crownKind: 'ice' | 'vents' | 'gravity' = 'ice';
  private windX = 0;
  private windY = 0;
  private dummyUid = 0;
  private waveUid = 0;
  private bossSpawnedForStage = false;
  private holdDone = false;
  private guardWarned = false;
  private lastVentWarn = -99;
  private rushGateDelay = 0;
  private resonanceHits = new Map<number, number>();
  private huntNextIn = 0.5;
  private huntSupportTimer = 4;
  private huntSupportToggle = false;
  private huntTargetAlive = false;
  private lastKillX = 0;
  private lastKillY = 0;
  private hazardInit = false;
  private tutorialHintStage = 0;
  private barrierHitCd = 0;
  private missionCleanupDone = false;

  /** Public read-only bits used by the app shell. */
  get isClassic(): boolean {
    return this.classic;
  }

  constructor(
    textures: GameTextures,
    bg: Background,
    audio: AudioEngine,
    snapshot: LaunchSnapshot,
    options: RunOptions,
  ) {
    this.textures = textures;
    this.bg = bg;
    this.audio = audio;
    this.snapshot = snapshot;
    this.stats = snapshot.stats;
    this.options = options;
    this.classic = snapshot.mode === 'classic';
    this.hintsEnabled = options.hints;
    this.tutorial = !!snapshot.tutorial && this.hintsEnabled;

    this.encounterSeed = snapshot.encounterSeed;
    this.encRng = new Rng(snapshot.encounterSeed);
    this.lootRng = new Rng(snapshot.lootSeed);
    this.draftRng = new Rng(snapshot.draftSeed);
    const hSeed = hashString(`${snapshot.seed}:hazard`);
    this.hazardRng = new Rng(hSeed);

    this.fx = new FX(textures.particle, textures.ring, this.ringLayer);
    this.world.addChild(
      this.groundG,
      this.skillDecoG,
      this.pickupLayer,
      this.hazardLayer,
      this.enemyLayer,
      this.playerLayer,
      this.bulletLayer,
      this.enemyBulletLayer,
      this.fx.particleContainer,
      this.ringLayer,
      this.warnG,
    );

    this.playerAura = new Sprite(textures.ring);
    this.playerAura.anchor.set(0.5);
    this.playerAura.blendMode = 'add';
    this.playerAura.tint = snapshot.stats.primaryColor;
    this.playerAura.visible = false;

    this.playerSprite = new Sprite(textures.ships[snapshot.shipId]);
    this.playerSprite.anchor.set(0.5);
    this.playerSprite.scale.set(0.5);
    this.playerSprite.visible = false;

    this.decoySprite = new Sprite(textures.ships[snapshot.shipId]);
    this.decoySprite.anchor.set(0.5);
    this.decoySprite.scale.set(0.5);
    this.decoySprite.alpha = 0.55;
    this.decoySprite.visible = false;

    this.playerLayer.addChild(this.playerAura, this.playerSprite, this.decoySprite);

    this.hud = {
      classic: this.classic,
      active: true,
      score: 0,
      wave: 1,
      waveLabel: 'WAVE',
      hp: snapshot.stats.hull,
      maxHp: snapshot.stats.hull,
      platingReady: false,
      platingRatio: 0,
      combo: 1,
      comboRatio: 0,
      nova: 0,
      dashRatio: 1,
      objectiveTitle: '',
      objectiveDetail: '',
      objectiveProgress: 0,
      objectiveTimer: '',
      bosses: [],
      relayHp: 0,
      relayMax: 0,
      relayVisible: false,
      shipName: SHIPS[snapshot.shipId].name,
      skillName: SHIPS[snapshot.shipId].skillName,
      ultName: SHIPS[snapshot.shipId].ultName,
      coreName: SHIPS[snapshot.shipId].coreName,
      skillCooldown: 0,
      skillRatio: 1,
      skillReady: true,
      skillActive: false,
      skillActiveRemaining: 0,
      skillRelease: false,
      ultimateReady: false,
      coreActive: false,
      coreTimer: 0,
      coreDuration: 8,
      augments: [],
      range: null,
      hint: null,
      hintKey: '',
      draft: null,
      gate: null,
      provisionalCredits: 0,
      activeTime: 0,
      kills: 0,
      bossRush: snapshot.mode === 'bossrush',
      bossSplits: [],
      isDuel: false,
      chargeReadyNotified: false,
      invulnerable: !snapshot.hullDamage,
    };

    this.resetRun();
  }

  // -------------------------------------------------------------------------
  // Setup helpers
  // -------------------------------------------------------------------------

  private resetRun(): void {
    const snap = this.snapshot;
    this.maxHp = this.stats.hull;
    this.hp = this.maxHp;
    this.charge = snap.startCharge;
    this.coreDuration = this.stats.coreDuration;
    this.platTimer = 0;
    this.platingReady = false;
    this.aim = -Math.PI / 2;
    this.iframes = 1.2;
    this.playerAlive = true;
    this.fireCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashBuffer = 0;
    this.dashHitUids.clear();
    this.clearSkillState();
    this.dashDirX = 1;
    this.dashDirY = 0;
    this.fireArmed = true;
    this.fireToggle = false;
    this.fireWasDown = false;
    this.novaReadyNotified = false;
    this.skillReadyNotified = true;
    this.playerSprite.visible = true;
    this.playerSprite.texture = this.textures.ships[snap.shipId];
    this.playerSprite.tint = snap.stats.primaryColor;
    this.decoySprite.texture = this.textures.ships[snap.shipId];
    this.decoySprite.tint = snap.stats.primaryColor;
    this.playerSprite.alpha = 1;
    this.bg.setSector(this.classic ? 0x59d7ff : SECTORS[snap.sector].color);

    // Starting bounds.
    this.w = this.classic ? Math.max(320, this.screenW) : WORLD_W;
    this.h = this.classic ? Math.max(240, this.screenH) : WORLD_H;
    this.computeBounds();
    this.px = (this.bx0 + this.bx1) / 2;
    this.py = this.classic ? this.h * 0.56 : this.by0 + (this.by1 - this.by0) * 0.68;

    // Start augments (currently only used for tests / future modifiers).
    for (const k of Object.keys(snap.startAugments) as AugmentId[]) {
      const n = snap.startAugments[k] ?? 0;
      if (n > 0) this.augments[k] = Math.min(AUGMENTS[k].cap, n);
    }
    this.applyStartAugmentStats();

    // Hive drones.
    this.initDrones();

    // Scenario.
    switch (snap.scenario) {
      case 'mission':
        this.initMission();
        break;
      case 'range':
        this.initRange();
        break;
      case 'bosslab':
        this.initBossLab();
        break;
      case 'bossrush':
        this.initBossRush();
        break;
      case 'waves':
      case 'daily':
        this.initWaves();
        break;
    }
    this.updateHudView();
  }

  private applyStartAugmentStats(): void {
    // Applied once at construction; currently startAugments is empty for shipped playlists.
  }

  private applyFlightOptionsToAudio(): void {
    // Audio gains/pressure are owned by the app; the engine only calls cues.
  }

  private computeBounds(): void {
    if (this.classic) {
      this.bx0 = 0;
      this.by0 = 0;
      this.bx1 = this.w;
      this.by1 = this.h;
      return;
    }
    this.bx0 = 0;
    this.by0 = 0;
    this.bx1 = WORLD_W;
    this.by1 = WORLD_H;
    if (this.snapshot.modifiers.closeOrbit) {
      this.bx0 = 170;
      this.by0 = 120;
      this.bx1 = WORLD_W - 170;
      this.by1 = WORLD_H - 120;
    }
  }

  private get boundsW(): number {
    return this.bx1 - this.bx0;
  }

  private get boundsH(): number {
    return this.by1 - this.by0;
  }

  private initDrones(): void {
    for (const d of this.drones) {
      d.active = false;
    }
    if (this.snapshot.shipId !== 'hive') return;
    const n = this.specIs('hive', 'a') ? 3 : 2;
    for (let i = 0; i < n; i++) this.acquireDrone(false, false, i);
  }

  private specIs(ship: ShipId, slot: 'a' | 'b'): boolean {
    return this.snapshot.shipId === ship && this.stats.spec === slot;
  }

  private acquireDrone(assault: boolean, temp: boolean, phaseHint = 0): DroneRec {
    let d = this.drones.find((x) => !x.active);
    if (!d) {
      d = { active: false, assault: false, temp: false, x: this.px, y: this.py, fireTimer: 0, phase: 0 };
      this.drones.push(d);
    }
    d.active = true;
    d.assault = assault;
    d.temp = temp;
    d.x = this.px + Math.cos(phaseHint * 2.1) * 40;
    d.y = this.py + Math.sin(phaseHint * 2.1) * 40;
    d.fireTimer = 0.2 + phaseHint * 0.05;
    d.phase = phaseHint * 1.7 + (assault ? 0 : Math.PI / 2);
    return d;
  }

  // -------------------------------------------------------------------------
  // Layout / pointer mapping
  // -------------------------------------------------------------------------

  layout(screenW: number, screenH: number): void {
    this.screenW = Math.max(320, screenW);
    this.screenH = Math.max(240, screenH);
    if (this.classic) {
      const newW = this.screenW;
      const newH = this.screenH;
      const oldW = this.w;
      const oldH = this.h;
      this.w = newW;
      this.h = newH;
      this.scale = 1;
      this.offX = 0;
      this.offY = 0;
      this.computeBounds();
      if (this.playerAlive && oldW > 0 && oldH > 0) {
        if (this.phase === 'active') {
          this.px = clamp((this.px / oldW) * newW, 20, newW - 20);
          this.py = clamp((this.py / oldH) * newH, 20, newH - 20);
        }
      }
    } else {
      this.scale = Math.min(this.screenW / WORLD_W, this.screenH / WORLD_H);
      this.offX = (this.screenW - WORLD_W * this.scale) / 2;
      this.offY = (this.screenH - WORLD_H * this.scale) / 2;
      this.w = WORLD_W;
      this.h = WORLD_H;
      this.computeBounds();
    }
    this.bg.resize(this.screenW, this.screenH, this.offX + this.bx0 * this.scale, this.offY + this.by0 * this.scale);
    this.world.scale.set(this.scale);
    this.world.position.set(this.offX, this.offY);
    this.fx.particleContainer.boundsArea = new Rectangle(-200, -200, this.w + 400, this.h + 400);
  }

  private pointerWorld(mx: number, my: number): { x: number; y: number } {
    if (this.classic) return { x: mx, y: my };
    return { x: (mx - this.offX) / this.scale, y: (my - this.offY) / this.scale };
  }

  /** Called by the app when the game is paused/resumed: fresh fire & ability input required. */
  freshInput(): void {
    this.fireArmed = false;
    this.fireToggle = false;
    this.fireWasDown = false;
    this.dashBuffer = 0;
    this.pendingDashPressed = false;
    this.pendingSkillPressed = false;
    this.pendingUltPressed = false;
    this.pendingSecondaryUltPressed = false;
  }

  /** Restore pointer target to centre-top in Classic when the mouse has not moved yet. */
  aimDefault(): void {
    const p = this.pointerWorld(this.screenW / 2, this.screenH * 0.2);
    this.aim = Math.atan2(p.y - this.py, p.x - this.px);
  }

  // -------------------------------------------------------------------------
  // Frame entry
  // -------------------------------------------------------------------------
  frame(rawDeltaMS: number, input: FrameInput): void {
    const rawDt = clamp(rawDeltaMS, 0, 50) / 1000;
    if (!this.options.reduceMotion) this.bg.update(rawDt);
    this.runTime += rawDt;
    this.processInputState(input);

    if (this.phase === 'active') {
      const dashEdge = input.dashPressed || this.pendingDashPressed;
      const skillEdge = input.skillPressed || this.pendingSkillPressed;
      const ultEdge = input.ultPressed || this.pendingUltPressed;
      const secondaryUltEdge = input.secondaryUltPressed || this.pendingSecondaryUltPressed;
      this.simAcc = Math.min(STEP * 4, this.simAcc + rawDt);
      let steps = 0;
      while (this.simAcc >= STEP && steps < 4) {
        this.simAcc -= STEP;
        steps++;
        // Pressed flags belong to exactly one simulation step, not every substep.
        const stepInput: FrameInput =
          steps === 1
            ? {
                ...input,
                dashPressed: dashEdge,
                skillPressed: skillEdge,
                ultPressed: ultEdge,
                secondaryUltPressed: secondaryUltEdge,
              }
            : {
                ...input,
                dashPressed: false,
                skillPressed: false,
                ultPressed: false,
                secondaryUltPressed: false,
              };
        this.step(STEP, stepInput);
        if (this.phase !== 'active') break;
      }
      if (steps > 0) {
        this.pendingDashPressed = false;
        this.pendingSkillPressed = false;
        this.pendingUltPressed = false;
        this.pendingSecondaryUltPressed = false;
      } else {
        this.pendingDashPressed = dashEdge;
        this.pendingSkillPressed = skillEdge;
        this.pendingUltPressed = ultEdge;
        this.pendingSecondaryUltPressed = secondaryUltEdge;
      }
      if (this.phase !== 'active') {
        this.simAcc = 0;
        this.pendingDashPressed = false;
        this.pendingSkillPressed = false;
        this.pendingUltPressed = false;
        this.pendingSecondaryUltPressed = false;
      }
      if (steps > 0) this.fx.update(rawDt);
    } else if (this.phase === 'finishing') {
      // Death / victory beat: effects keep moving, simulation is frozen.
      this.fx.update(rawDt * 0.5);
      this.updateShake(rawDt);
      this.warnG.clear();
      this.groundG.clear();
      this.finishTimer -= rawDt;
      if (this.finishTimer <= 0) {
        this.phase = 'ended';
        this.hintText = null;
      }
    } else if (this.phase === 'ended') {
      this.fx.update(rawDt);
      this.updateShake(rawDt);
    } else {
      // draft / gate: frozen combat, subtle world FX continue.
      this.pendingDashPressed = false;
      this.pendingSkillPressed = false;
      this.pendingUltPressed = false;
      this.pendingSecondaryUltPressed = false;
      this.fx.update(rawDt);
      this.updateShake(rawDt);
      if (this.phase === 'gate') this.drawGateGraphics();
    }
    this.syncSprites();
    this.updateHudView();
    this.hud.active = this.phase === 'active';
  }

  private processInputState(input: FrameInput): void {
    const p = this.pointerWorld(input.mx, input.my);
    this.aimCursorX = p.x;
    this.aimCursorY = p.y;
    if (this.playerAlive) {
      const adx = p.x - this.px;
      const ady = p.y - this.py;
      if (adx * adx + ady * ady > 9) this.aim = Math.atan2(ady, adx);
    }
    if (!input.fireDown) this.fireArmed = true;
    if (this.phase !== 'active') return;
    // Toggle fire handling (hold/toggle is an accessibility setting).
    if (this.options.fireToggle) {
      if (input.firePressed && this.fireArmed) this.fireToggle = !this.fireToggle;
    } else {
      this.fireToggle = false;
    }
    this.fireWasDown = input.fireDown;
  }

  private updateShake(rawDt: number): void {
    const mul = this.options.shake * (this.options.reduceMotion ? 0 : 1);
    if (this.shake > 0.05) {
      this.shake *= Math.exp(-7.5 * rawDt);
      if (this.shake < 0.05) this.shake = 0;
      const s = this.shake * mul;
      this.world.position.set(this.offX + (Math.random() * 2 - 1) * s, this.offY + (Math.random() * 2 - 1) * s);
    } else if (this.shake !== 0) {
      this.shake = 0;
      this.world.position.set(this.offX, this.offY);
    }
  }

  private fxCount(n: number): number {
    return Math.max(1, Math.round(n * clamp(this.options.fxDensity, 0.2, 1)));
  }

  // -------------------------------------------------------------------------
  // Pool helpers
  // -------------------------------------------------------------------------

  private acquireBullet(): PBullet | null {
    if (this.bullets.length >= MAX_PLAYER_BULLETS) return null;
    let b = this.freeBullets.pop();
    if (!b) {
      const sprite = new Sprite(this.textures.bullet);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.bulletLayer.addChild(sprite);
      b = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 5,
        life: 0,
        dmg: 1,
        pierce: 0,
        hitUids: [],
        forked: false,
        fork: false,
        forkDmg: 0,
        splashR: 0,
        splashDmg: 0,
        chain: false,
        mark: false,
        orbHeavy: false,
        bonusShot: false,
        ringSprite: null,
        source: 'primary',
        castId: 0,
        color: 0xffffff,
        scaleX: 0.5,
        scaleY: 0.5,
        tex: 'bullet',
        sprite,
      };
    }
    b.active = true;
    b.hitUids.length = 0;
    b.pierce = 0;
    b.forked = false;
    b.fork = false;
    b.forkDmg = 0;
    b.splashR = 0;
    b.splashDmg = 0;
    b.chain = false;
    b.mark = false;
    b.orbHeavy = false;
    b.bonusShot = false;
    if (b.ringSprite) b.ringSprite.visible = false;
    b.source = 'primary';
    b.castId = 0;
    b.color = 0xffffff;
    b.scaleX = 0.5;
    b.scaleY = 0.5;
    b.tex = 'bullet';
    b.life = 1.1;
    b.r = 5;
    b.sprite.visible = true;
    b.sprite.alpha = 1;
    b.sprite.rotation = 0;
    this.bullets.push(b);
    return b;
  }

  private releaseBulletAt(index: number): void {
    const b = this.bullets[index];
    const last = this.bullets.pop()!;
    if (index < this.bullets.length) this.bullets[index] = last;
    b.active = false;
    b.sprite.visible = false;
    if (b.ringSprite) b.ringSprite.visible = false;
    this.freeBullets.push(b);
  }

  private acquireEnemyBullet(): EBullet | null {
    if (this.enemyBullets.length >= MAX_ENEMY_BULLETS) return null;
    let b = this.freeEnemyBullets.pop();
    if (!b) {
      const sprite = new Sprite(this.textures.orb);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.enemyBulletLayer.addChild(sprite);
      b = { active: false, x: 0, y: 0, vx: 0, vy: 0, r: 6, life: 0, color: COLORS.pink, sprite };
    }
    b.active = true;
    b.sprite.visible = true;
    b.color = COLORS.pink;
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

  private clearEnemyBullets(fx: boolean): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (fx) {
        this.fx.burst(b.x, b.y, {
          count: this.fxCount(2),
          speedMin: 20,
          speedMax: 120,
          lifeMin: 0.15,
          lifeMax: 0.35,
          sizeMin: 4,
          sizeMax: 9,
          colors: [0xffffff, b.color],
          drag: 2.5,
        });
      }
      this.releaseEnemyBulletAt(i);
    }
  }

  private acquirePickup(kind: PickupRec['kind'], x: number, y: number, vx = 0, vy = 0): PickupRec | null {
    if (this.pickups.length >= MAX_PICKUPS) return null;
    let p = this.freePickups.pop();
    if (!p) {
      const sprite = new Sprite(this.textures.shard);
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.visible = false;
      this.pickupLayer.addChild(sprite);
      p = {
        active: false,
        kind,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        r: 24,
        life: 0,
        t: 0,
        age: 0,
        baseScale: 0.56,
        spin: 0,
        warned: false,
        sprite,
      };
    }
    p.active = true;
    p.kind = kind;
    p.x = clamp(x, this.bx0 + 16, this.bx1 - 16);
    p.y = clamp(y, this.by0 + 16, this.by1 - 16);
    p.vx = vx;
    p.vy = vy;
    p.t = 0;
    p.age = 0;
    p.r = kind === 'shard' ? 24 : kind === 'health' ? 28 : 30;
    p.life = kind === 'shard' ? 13 : kind === 'health' ? 16 : 12;
    p.baseScale = kind === 'shard' ? 0.56 : kind === 'health' ? 0.62 : 0.72;
    p.spin = kind === 'shard' ? this.lootRng.range(-4.5, 4.5) : 0;
    p.warned = false;
    const sp = p.sprite;
    if (kind === 'shard') {
      sp.texture = this.textures.shard;
      sp.tint = 0x86f7ff;
    } else if (kind === 'health') {
      sp.texture = this.textures.health;
      sp.tint = 0x6dffb0;
    } else {
      sp.texture = this.textures.core;
      sp.tint = this.stats.primaryColor;
    }
    sp.visible = true;
    sp.alpha = 1;
    sp.x = p.x;
    sp.y = p.y;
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

  private acquirePart(type: PartRec['type'], owner: BossId, x: number, y: number, r: number, hp: number): PartRec {
    let p = this.freeParts.pop();
    if (!p) {
      const sprite = new Sprite(this.textures.mirror);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.hazardLayer.addChild(sprite);
      p = { active: false, uid: 0, type, owner, x: 0, y: 0, r: 0, hp: 1, maxHp: 1, flash: 0, t: 0, angle: 0, sprite };
    }
    p.active = true;
    p.uid = this.nextUid++;
    p.type = type;
    p.owner = owner;
    p.x = x;
    p.y = y;
    p.r = r;
    p.hp = hp;
    p.maxHp = hp;
    p.flash = 0;
    p.t = 0;
    p.angle = 0;
    const sp = p.sprite;
    sp.visible = true;
    sp.alpha = 1;
    if (type === 'mirror') {
      sp.texture = this.textures.mirror;
      sp.tint = 0xe8fbff;
      sp.scale.set((r / 16) * 0.5);
    } else if (type === 'vent') {
      sp.texture = this.textures.crucible;
      sp.tint = 0xffb14d;
      sp.scale.set((r / 40) * 0.5);
    } else {
      sp.texture = this.textures.grunt;
      sp.tint = 0xffe8a8;
      sp.scale.set((r / 15) * 0.5);
    }
    sp.x = x;
    sp.y = y;
    this.parts.push(p);
    return p;
  }

  private releasePartAt(index: number): void {
    const p = this.parts[index];
    const last = this.parts.pop()!;
    if (index < this.parts.length) this.parts[index] = last;
    p.active = false;
    p.sprite.visible = false;
    this.freeParts.push(p);
  }

  private clearParts(owner?: BossId): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      if (owner && this.parts[i].owner !== owner) continue;
      this.releasePartAt(i);
    }
  }

  private releaseEnemy(e: EnemyRec): void {
    e.active = false;
    e.sprite.visible = false;
    this.freeEnemies.push(e);
  }

  private clearBattlefield(): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) this.releaseEnemy(this.enemies[i]);
    this.enemies.length = 0;
    for (let i = this.bullets.length - 1; i >= 0; i--) this.releaseBulletAt(i);
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) this.releaseEnemyBulletAt(i);
    for (let i = this.pickups.length - 1; i >= 0; i--) this.releasePickupAt(i);
    this.clearParts();
    this.spawnQueue.length = 0;
    this.formationPending.length = 0;
    for (const r of this.ribbons) r.active = false;
    this.skySweeps.length = 0;
    this.delayedShots.length = 0;
    for (const d of this.drones) d.active = false;
    this.skyActive = false;
    this.cloudburstTimer = 0;
    this.domeActive = false;
    this.zeroActive = false;
    this.singActive = false;
    this.clearSkillState();
    this.twinKillGap = null;
    this.firstTwinDeathTime = null;
    this.bossFightLive = false;
    this.bossWaveActive = false;
  }

  private event(e: RunEvent): void {
    this.events.push(e);
  }

  private toast(text: string, tone: RunEvent['tone'] = 'cyan', ms = 1600): void {
    this.event({ type: 'toast', text, tone, ms });
  }

  private banner(main: string, sub: string, kind: RunEvent['kind'] = 'normal'): void {
    this.event({ type: 'banner', main, sub, kind });
  }

  private flash(kind: 'hurt' | 'nova' | 'heal'): void {
    if (this.options.reduceFlashes && kind !== 'hurt') return;
    this.event({ type: 'flash', kind });
  }

  private setHint(key: string, text: string): void {
    if (!this.tutorial || !this.hintsEnabled) return;
    if (this.hintKey === key) return;
    this.hintKey = key;
    this.hintText = text;
  }

  private clearHint(key: string): void {
    if (this.hintKey === key) {
      this.hintKey = '';
      this.hintText = null;
    }
  }

  /** Skip/hide tutorial hints for this flight (button on the hint bar). */
  skipHints(): void {
    this.hintsEnabled = false;
    this.tutorial = false;
    this.hintKey = '';
    this.hintText = null;
  }

  // -------------------------------------------------------------------------
  // STEP
  // -------------------------------------------------------------------------

  private step(dt: number, input: FrameInput): void {
    this.runTime += 0; // runTime advances in frame()
    let sdt = dt;
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      sdt = dt * 0.08;
    } else if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      sdt = dt * 0.42;
    }
    this.activeTime += dt;

    // Combo timer counts in simulation time; frozen during forced downtime in new modes.
    const forcedDowntime =
      this.snapshot.scenario === 'mission'
        ? this.stagePhase !== 'running'
        : !this.classic &&
          !this.waveActive &&
          this.intermission > 0 &&
          this.snapshot.scenario !== 'range' &&
          this.snapshot.scenario !== 'bosslab' &&
          this.snapshot.scenario !== 'bossrush';
    if (this.comboTimer > 0 && !forcedDowntime) {
      this.comboTimer -= sdt;
      if (this.comboTimer <= 0) {
        this.comboStreak = 0;
        this.comboMult = 1;
      }
    }

    // Clocks
    if (this.iframes > 0) this.iframes -= sdt;
    if (this.fireCooldown > 0) this.fireCooldown -= sdt;
    if (this.dashCooldown > 0) this.dashCooldown -= sdt;
    if (this.dashBuffer > 0) this.dashBuffer -= sdt;
    if (this.skillCooldown > 0) {
      this.skillCooldown -= sdt;
      if (this.skillCooldown <= 0) {
        this.skillCooldown = 0;
        if (!this.classic && !this.skillReadyNotified) {
          this.skillReadyNotified = true;
          this.audio.skillReady();
        }
      }
    }
    if (this.hiveFocusTimer > 0) {
      this.hiveFocusTimer -= sdt;
      if (this.hiveFocusTimer <= 0) this.hiveFocusUid = 0;
    }
    if (this.coreTimer > 0 && !this.classic) {
      this.coreTimer -= sdt;
      if (this.coreTimer <= 2 && !this.coreWarned) {
        this.coreWarned = true;
        this.toast(`${SHIPS[this.snapshot.shipId].coreName.toUpperCase()} ENDING IN 2s`, 'amber', 1500);
      }
      if (this.coreTimer <= 0) {
        this.coreTimer = 0;
        this.onCoreExpired();
      }
    }
    if (this.snapshot.shipId === 'bastion' && !this.platingReady && this.platTimer < 15) {
      this.platTimer = Math.min(15, this.platTimer + sdt);
      if (this.platTimer >= 15) {
        this.platingReady = true;
        this.fx.ring(this.px, this.py, 20, 56, 0xffc14d, 0.35, 0.7);
      }
    }

    // Player
    this.updatePlayer(sdt, input);
    if (this.phase !== 'active') {
      this.updateHudView();
      return;
    }

    // Director (waves / mission stages / pulses)
    this.updateDirector(sdt);

    // Hazards
    this.updateHazards(sdt);

    // Enemies & bosses
    this.updateEnemies(sdt);
    this.separateEnemies();
    this.updateParts(sdt);

    // Projectiles & effects
    this.updateBullets(sdt);
    this.updateEnemyBullets(sdt);
    this.updateDelayedShots(sdt);
    this.updateRibbons(sdt);
    this.updateSpecialAreas(sdt);
    this.updatePickups(sdt);

    // Collisions
    this.resolveCollisions(sdt);

    // Post-collision flow
    if (this.phase === 'active') {
      this.updateDirectorPost(sdt);
    }

    // Core drops
    this.updateCoreCadence(sdt);

    this.updateHudView();
  }

  // =========================================================================
  // PUBLIC FLOW CONTROLS
  // =========================================================================

  /** Evolved draft choice (index or null = skip). */
  chooseDraft(optionIndex: number | null): void {
    if (this.phase !== 'draft' || !this.draftOptions) return;
    if (optionIndex !== null) {
      const opt = this.draftOptions[optionIndex];
      if (!opt) return;
      if (opt.kind === 'augment') {
        const id = opt.id as AugmentId;
        const cur = this.augments[id] ?? 0;
        if (cur < AUGMENTS[id].cap) {
          this.augments[id] = cur + 1;
          if (id === 'frame') {
            this.maxHp = Math.min(SHIPS[this.snapshot.shipId].hull + 8, this.maxHp + 1);
            this.hp = Math.min(this.maxHp, this.hp + 1);
          }
          this.toast(`${AUGMENTS[id].name.toUpperCase()} ACQUIRED`, 'mint', 1500);
        }
      } else if (opt.kind === 'repair') {
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + 1);
        if (this.hp > before) {
          this.audio.heal();
          this.toast('HULL REPAIRED +1', 'mint', 1400);
        }
      } else if (opt.kind === 'charge') {
        this.charge = Math.min(NOVA_MAX, this.charge + 25);
        this.toast('CHARGE +25', 'cyan', 1400);
      }
      this.audio.uiClick();
    }
    this.draftOptions = null;
    this.phase = 'active';
    this.intermission = 1.4;
    this.freshInput();
    this.updateHudView();
  }

  /** Dismiss the Boss Rush ready gate and start the next fight. */
  continueGate(): void {
    if (this.phase !== 'gate') return;
    this.startBossRushFight();
  }

  /** Abandon the flight (pause menu quit). No rewards. */
  quitFlight(): void {
    if (this.finalFacts) return;
    this.finishCause = 'Flight abandoned.';
    this.finishRun(false, 'quit', 'Flight abandoned.');
    this.finishTimer = 0.05;
  }

  /** Reset Target Range counters and dummy. */
  resetRange(): void {
    this.dmgLog.length = 0;
    this.rangeHits = 0;
    this.rangeStats = null;
    this.dummyLastTtk = null;
    this.dummyDamageStart = null;
    this.rangeFirstHitAt = null;
    this.rangeResetAt = this.activeTime;
    this.dummySpawnAt = this.activeTime;
    if (this.dummyUid > 0) {
      const e = this.enemies.find((x) => x.uid === this.dummyUid && x.active);
      if (e) {
        e.hp = e.maxHp;
        e.flash = 0;
      } else {
        this.spawnDummy();
      }
    } else {
      this.spawnDummy();
    }
    this.dummyRespawn = 0;
    this.updateHudView();
  }

  dispose(): void {
    this.bg.setSector();
    this.fx.clearAll();
    this.clearBattlefield();
    for (const b of this.enemies) b.sprite.destroy();
    this.enemies.length = 0;
    if (this.world.parent) this.world.parent.removeChild(this.world);
    this.world.destroy({ children: true });
  }

  // =========================================================================
  // PLAYER
  // =========================================================================

  private comboWindow(): number {
    if (this.classic) return COMBO_WINDOW;
    return COMBO_WINDOW + 0.5 * (this.augments.deadCalm ?? 0);
  }

  private effectiveSkillCd(): number {
    if (this.snapshot.cooldownMode === 'instant') return 0.001;
    const base = SHIPS[this.snapshot.shipId].skillCooldown;
    const cdr = Math.min(0.35, this.stats.cooldownReduction + 0.08 * (this.augments.flywheel ?? 0));
    return base * (1 - cdr);
  }

  private effectiveCoreDuration(): number {
    return this.stats.coreDuration + 2 * (this.augments.hotStart ?? 0);
  }

  private effDashCd(): number {
    if (this.snapshot.cooldownMode === 'instant') return 0.01;
    return Math.max(0.15, this.stats.dashCd);
  }

  private updatePlayer(dt: number, input: FrameInput): void {
    if (!this.playerAlive) return;
    const prevPx = this.px;
    const prevPy = this.py;
    let dashedThisStep = false;
    const ship = this.snapshot.shipId;
    const mvx = input.moveX;
    const mvy = input.moveY;
    const moveLen = Math.hypot(mvx, mvy);

    // Active hover timers
    if (this.hoverTime > 0) this.hoverTime -= dt;

    // Pull fields / tethers modify effective speed.
    this.tethered = false;
    if (!this.classic) {
      for (const e of this.enemies) {
        if (e.active && e.kind === 'leech' && e.leechState === 2) {
          this.tethered = true;
          break;
        }
      }
    }
    const speedMul = (this.tethered ? 0.55 : 1) * (this.hoverTime > 0 ? 0.85 : 1);
    const speed = this.stats.speed * speedMul;

    // Dash (brief input buffer makes edge inputs reliable around cooldown boundaries)
    if (input.dashPressed) this.dashBuffer = 0.14;
    if (this.dashBuffer > 0 && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      this.dashBuffer = 0;
      let dx = mvx;
      let dy = mvy;
      if (dx === 0 && dy === 0) {
        dx = Math.cos(this.aim);
        dy = Math.sin(this.aim);
      }
      const len = Math.hypot(dx, dy) || 1;
      this.dashDirX = dx / len;
      this.dashDirY = dy / len;
      this.dashTimer = DASH_TIME;
      this.dashCooldown = this.effDashCd();
      this.iframes = Math.max(this.iframes, DASH_TIME + 0.1);
      this.dashStartX = this.px;
      this.dashStartY = this.py;
      this.dashHitUids.clear();
      this.dashRibbonPending = true;
      this.tutDashed = true;
      this.audio.dash();
      const dashColor = this.classic ? COLORS.cyan : this.stats.primaryColor;
      this.fx.ring(this.px, this.py, 10, 62, dashColor, 0.28, 0.85);
      this.fx.burst(this.px, this.py, {
        count: this.fxCount(8),
        speedMin: 60,
        speedMax: 260,
        lifeMin: 0.15,
        lifeMax: 0.35,
        sizeMin: 4,
        sizeMax: 10,
        colors: [0xffffff, dashColor],
        drag: 3,
        endScale: 0.05,
      });
      // Dash breaks leech tethers.
      if (!this.classic) {
        for (const e of this.enemies) {
          if (e.active && e.kind === 'leech' && e.leechState === 2) {
            e.leechState = 3;
            e.leechTimer = 2.0;
          }
        }
      }
    }

    if (this.dashTimer > 0) {
      dashedThisStep = true;
      this.dashTimer -= dt;
      this.pvx = this.dashDirX * DASH_SPEED;
      this.pvy = this.dashDirY * DASH_SPEED;
      const dashColor = this.classic ? COLORS.cyan : this.stats.primaryColor;
      for (let i = 0; i < 2; i++) {
        this.fx.emit(
          this.px + rand(-6, 6),
          this.py + rand(-6, 6),
          rand(-30, 30),
          rand(-30, 30),
          i === 0 ? 0xffffff : dashColor,
          rand(12, 24),
          rand(0.16, 0.3),
          { alpha: 0.7, drag: 2, sizeEnd: 0.05 },
        );
      }
      if (this.dashTimer <= 0) {
        this.pvx = this.dashDirX * speed * 0.75;
        this.pvy = this.dashDirY * speed * 0.75;
        // Kestrel Jetstream core / Slipstream augment ribbons.
        if (!this.classic) {
          const jet = ship === 'kestrel' && this.coreTimer > 0;
          const slip = (this.augments.slipstream ?? 0) > 0;
          if (jet || slip) {
            this.addRibbon(
              this.dashStartX,
              this.dashStartY,
              this.px,
              this.py,
              jet ? 2.0 : 1.0,
              jet ? 34 : 20,
              jet ? 0.55 : 0.3,
              ship === 'kestrel' ? 0xa8ff3d : this.stats.primaryColor,
              slip,
              jet,
            );
          }
          if (ship === 'specter') this.ambushReady = true;
        }
      }
    } else {
      const k = 1 - Math.exp(-13 * dt);
      this.pvx += (mvx * speed - this.pvx) * k;
      this.pvy += (mvy * speed - this.pvy) * k;
    }

    // Gravity pull fields (new modes only).
    if (!this.classic && this.pulls.length > 0) {
      for (const pl of this.pulls) {
        if (!pl.active || pl.state !== 2) continue;
        const dx = pl.x - this.px;
        const dy = pl.y - this.py;
        const d = Math.hypot(dx, dy) || 1;
        if (d < pl.r) {
          const f = (1 - d / pl.r) * 620;
          this.pvx += (dx / d) * f * dt;
          this.pvy += (dy / d) * f * dt;
        }
      }
    }

    this.px += this.pvx * dt;
    this.py += this.pvy * dt;
    const m = 22;
    if (this.classic) {
      this.px = clamp(this.px, m, this.w - m);
      this.py = clamp(this.py, m, this.h - m);
      if (this.px <= m || this.px >= this.w - m) this.pvx = 0;
      if (this.py <= m || this.py >= this.h - m) this.pvy = 0;
    } else {
      const margin = 22;
      this.px = clamp(this.px, this.bx0 + margin, this.bx1 - margin);
      this.py = clamp(this.py, this.by0 + margin, this.by1 - margin);
    }

    if (dashedThisStep && this.playerAlive) this.resolveDashImpacts(prevPx, prevPy);

    if (this.tutorial && moveLen > 0.1) this.tutMoved += Math.hypot(this.pvx, this.pvy) * dt;

    // Firing: Deathmark and all Q casts leave primary fire fully active.
    let firing = input.fireDown;
    if (this.options.fireToggle && this.fireToggle) firing = true;
    if (this.zeroActive) firing = false;

    if (firing && this.fireCooldown <= 0) {
      this.firePrimary();
    }

    // Skill: only a fresh press may cast or release Siege Ram; active casts never restart.
    if (!this.classic && input.skillPressed) {
      const cast = this.skillCast;
      if (cast && cast.kind === 'siegeram' && cast.phase === 'active' && cast.elapsed >= 0.25) {
        this.releaseSiegeWall();
      } else if (!this.skillIsActive() && this.skillCooldown <= 0) {
        this.castSkill();
      } else if (!this.skillIsActive()) {
        this.audio.deny();
      }
    }
    // Ultimate
    const ultPressed = input.ultPressed || (this.classic && input.secondaryUltPressed);
    if (ultPressed) {
      const ready = this.snapshot.ultMode === 'infinite' || this.charge >= NOVA_MAX;
      if (ready && !this.ultLocked()) {
        this.castUlt();
      } else {
        this.audio.deny();
      }
    }

    this.updateDronesFire(dt);

    // Mastery trail cosmetic (owned hull, 3 different Career clears).
    if (!this.classic && this.stats.trail) {
      this.trailAcc += dt;
      const speedNow = Math.hypot(this.pvx, this.pvy);
      if (speedNow > 30 && this.trailAcc >= 0.035) {
        this.trailAcc -= 0.035;
        this.fx.drift(
          this.px - Math.cos(this.aim) * 12 + rand(-3, 3),
          this.py - Math.sin(this.aim) * 12 + rand(-3, 3),
          -this.pvx * 0.08,
          -this.pvy * 0.08,
          this.stats.accent,
          this.dashTimer > 0 ? 16 : 11,
          0.34,
        );
      }
    }

    // Engine thrust particles.
    this.thrustAcc += dt;
    const thrRate = this.dashTimer > 0 ? 200 : 70;
    const thrStep = 1 / thrRate;
    let thrGuard = 0;
    while (this.thrustAcc >= thrStep && thrGuard++ < 8) {
      this.thrustAcc -= thrStep;
      const cx = Math.cos(this.aim);
      const cy = Math.sin(this.aim);
      const side = rand(-3.5, 3.5);
      const ox = this.px - cx * 17 - cy * side;
      const oy = this.py - cy * 17 + cx * side;
      this.thrusterColor = this.classic ? COLORS.cyan : this.stats.primaryColor;
      this.fx.thruster(ox, oy, this.aim, this.thrusterColor, 110);
    }
  }
  private thrusterColor = COLORS.cyan;

  private ultLocked(): boolean {
    for (const e of this.enemies) {
      if (e.active && e.isBoss && e.bState === 90) return true;
    }
    return false;
  }

  private canFire(): boolean {
    return this.playerAlive && this.phase === 'active';
  }

  private fireCooldownMax(): number {
    let rate = 0;
    if (!this.classic) {
      if (this.snapshot.shipId === 'vanguard' && this.coreTimer > 0) rate += 0.4;
      if (this.snapshot.shipId === 'kestrel') {
        const sp = Math.hypot(this.pvx, this.pvy);
        if (sp > this.stats.speed * 0.75) rate += 0.15;
      }
    }
    rate = Math.min(0.75, rate + this.stats.fireRateBonus);
    return this.stats.fireInterval / (1 + rate);
  }

  private spawnPBullet(opts: {
    x: number;
    y: number;
    angle: number;
    speed: number;
    dmg: number;
    r?: number;
    life?: number;
    pierce?: number;
    color?: number;
    tex?: 'bullet' | 'orb';
    scaleX?: number;
    scaleY?: number;
    source?: DmgSource;
    castId?: number;
    fork?: boolean;
    forkDmg?: number;
    splashR?: number;
    splashDmg?: number;
    chain?: boolean;
    mark?: boolean;
    orbHeavy?: boolean;
    bonusShot?: boolean;
    inheritVel?: boolean;
  }): PBullet | null {
    const b = this.acquireBullet();
    if (!b) return null;
    b.x = opts.x;
    b.y = opts.y;
    b.vx = Math.cos(opts.angle) * opts.speed;
    b.vy = Math.sin(opts.angle) * opts.speed;
    if (opts.inheritVel) {
      b.vx += this.pvx * 0.15;
      b.vy += this.pvy * 0.15;
    }
    b.r = opts.r ?? 5;
    b.life = opts.life ?? 1.1;
    b.dmg = opts.dmg;
    b.pierce = opts.pierce ?? 0;
    b.color = opts.color ?? (this.classic ? 0x9af9ff : this.stats.primaryColor);
    b.tex = opts.tex ?? 'bullet';
    b.scaleX = opts.scaleX ?? 0.5;
    b.scaleY = opts.scaleY ?? 0.5;
    b.source = opts.source ?? 'primary';
    b.castId = opts.castId ?? 0;
    b.fork = opts.fork ?? false;
    b.forkDmg = opts.forkDmg ?? 0;
    b.splashR = opts.splashR ?? 0;
    b.splashDmg = opts.splashDmg ?? 0;
    b.chain = opts.chain ?? false;
    b.mark = opts.mark ?? false;
    b.orbHeavy = opts.orbHeavy ?? false;
    b.bonusShot = opts.bonusShot ?? false;
    if (b.orbHeavy) {
      if (!b.ringSprite) {
        const ring = new Sprite(this.textures.ring);
        ring.anchor.set(0.5);
        ring.blendMode = 'add';
        ring.tint = 0xffffff;
        this.bulletLayer.addChild(ring);
        b.ringSprite = ring;
      }
      b.ringSprite.visible = true;
      b.ringSprite.x = b.x;
      b.ringSprite.y = b.y;
      b.ringSprite.alpha = 0.9;
      b.ringSprite.scale.set(0.23);
    }
    return b;
  }

  private firePrimary(): void {
    if (!this.canFire()) return;
    const ship = this.snapshot.shipId;
    const color = this.classic ? 0x9af9ff : this.stats.primaryColor;
    const shotIndex = this.volleyCount;
    this.volleyCount++;
    this.attackAnimTimer = 0.08;
    this.tutShots++;

    if (this.classic) {
      // Original Vanguard Pulse — exact reference behavior.
      const a = this.aim + (Math.random() - 0.5) * 0.03;
      const mx = this.px + Math.cos(this.aim) * 22;
      const my = this.py + Math.sin(this.aim) * 22;
      const b = this.spawnPBullet({
        x: mx,
        y: my,
        angle: a,
        speed: BULLET_SPEED,
        dmg: 1,
        r: 5,
        life: 1.1,
        color: 0x9af9ff,
        tex: 'bullet',
        scaleX: 0.5,
        scaleY: 0.5,
        source: 'primary',
        inheritVel: true,
      });
      if (b) {
        b.life = 1.1;
      }
      this.audio.shoot();
      this.fx.burst(mx, my, {
        count: this.fxCount(3),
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
      this.fireCooldown = this.fireCooldownMax();
      return;
    }

    const mx = this.px + Math.cos(this.aim) * 22;
    const my = this.py + Math.sin(this.aim) * 22;
    const spec = this.stats.spec;
    const splitEcho = (this.augments.splitEcho ?? 0) > 0 && this.volleyCount % 5 === 0;
    let eclipseHeavy = false;

    switch (ship) {
      case 'vanguard': {
        const a = this.aim + (Math.random() - 0.5) * 0.03;
        this.spawnPBullet({ x: mx, y: my, angle: a, speed: BULLET_SPEED, dmg: 1, r: 5, life: 1.1, color, scaleX: 0.5, scaleY: 0.5, inheritVel: true });
        if (splitEcho) this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: BULLET_SPEED, dmg: 0.5, r: 4, life: 1.1, color, scaleX: 0.42, scaleY: 0.42, inheritVel: true });
        break;
      }
      case 'kestrel': {
        const speedNow = Math.hypot(this.pvx, this.pvy);
        const fast = speedNow > this.stats.speed * 0.75;
        const spread = spec === 'b' ? 0.025 : fast ? 0.035 : 0.045;
        for (const s of [-1, 1]) {
          const a = this.aim + s * spread + (Math.random() - 0.5) * 0.01;
          this.spawnPBullet({ x: mx, y: my, angle: a, speed: 1180, dmg: 0.8, r: 4, life: 0.95, color, scaleX: 0.28, scaleY: 0.6, inheritVel: true });
        }
        if (speedNow >= this.stats.speed * 0.95) {
          this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: 1180, dmg: 0.4, r: 4, life: 0.95, color: this.stats.accent, scaleX: 0.3, scaleY: 0.68, inheritVel: true });
        }
        if (splitEcho) this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: 1180, dmg: 0.8, r: 4, life: 0.95, color, scaleX: 0.28, scaleY: 0.6, inheritVel: true });
        break;
      }
      case 'bastion': {
        const n = spec === 'b' ? 7 : 5;
        const half = 0.32;
        const centerIndex = (n - 1) / 2;
        const pelletMul = n === 7 ? 0.8 : 1;
        for (let i = 0; i < n; i++) {
          const off = (i / (n - 1) - 0.5) * 2 * half;
          const a = this.aim + off + (Math.random() - 0.5) * 0.03;
          const center = i === centerIndex;
          const dmg = (center ? 1.6 : 0.85) * pelletMul;
          const life = center ? 0.95 : 0.65;
          const sc = center ? 0.72 : 0.5;
          this.spawnPBullet({ x: mx, y: my, angle: a, speed: 760, dmg, r: 6, life, color, scaleX: sc, scaleY: sc,
            splashR: center ? 85 : 0, splashDmg: center ? 1.2 : 0, inheritVel: true });
        }
        if (this.coreTimer > 0) {
          // Siege: long-range center slug.
          this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: 1500, dmg: 2.4, r: 8, life: 1.4, pierce: 2, color: 0xffe6a8, scaleX: 0.55, scaleY: 0.95, inheritVel: true });
        }
        if (splitEcho) this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: 760, dmg: 0.8 * pelletMul, r: 5, life: 0.95, color, inheritVel: true });
        break;
      }
      case 'specter': {
        let dmg = 3.4;
        let pierce = 3;
        const bulletR = 9;
        let fork = false;
        if (spec === 'a') {
          dmg *= 0.85;
          fork = true;
        } else if (spec === 'b') {
          dmg *= 1.3;
          pierce = 1;
        }
        if (this.ambushReady) {
          dmg *= 1.5;
          this.ambushReady = false;
        }
        const a = this.aim + (Math.random() - 0.5) * 0.006;
        this.spawnPBullet({
          x: mx,
          y: my,
          angle: a,
          speed: 1500,
          dmg,
          r: bulletR,
          life: 0.85,
          pierce,
          color,
          scaleX: 0.34,
          scaleY: 1.15,
          fork,
          forkDmg: dmg * 0.55,
          inheritVel: true,
        });
        if (splitEcho) this.spawnPBullet({ x: mx, y: my, angle: a, speed: 1500, dmg: dmg * 0.5, r: 5, life: 0.85, pierce: 0, color, scaleX: 0.26, scaleY: 0.85, inheritVel: true });
        // Refraction core: repeat at half strength after 0.2 s.
        if (this.coreTimer > 0) {
          this.delayedShots.push({
            t: 0.2,
            x: mx,
            y: my,
            angle: a,
            dmg: dmg * 0.5,
            pierce,
            fork,
            forkDmg: dmg * 0.3,
            color,
            life: 0.85,
            speed: 1500,
            r: bulletR,
            castId: 0,
            source: 'primary',
          });
        }
        break;
      }
      case 'hive': {
        let dmg = 0.78 * (spec === 'a' ? 0.85 : 1);
        const a = this.aim + (Math.random() - 0.5) * 0.04;
        this.spawnPBullet({ x: mx, y: my, angle: a, speed: 1000, dmg, r: 5, life: 1.05, color, scaleX: 0.52, scaleY: 0.52, inheritVel: true, mark: true });
        if (splitEcho) this.spawnPBullet({ x: mx, y: my, angle: this.aim, speed: 1000, dmg: dmg * 0.5, r: 4, life: 1.05, color, scaleX: 0.4, scaleY: 0.4, inheritVel: true, mark: true });
        break;
      }
      case 'eclipse': {
        eclipseHeavy = shotIndex % 3 === 0;
        const directDmg = eclipseHeavy ? 3 : 1;
        let splashDmg = eclipseHeavy ? 1.7 : 0.5;
        let splashR = eclipseHeavy ? 90 : 55;
        if (spec === 'b') {
          splashDmg = eclipseHeavy ? 2.3 : 0.7;
          splashR = eclipseHeavy ? 60 : 37;
        }
        const chain = this.coreTimer > 0 && eclipseHeavy;
        const orbR = eclipseHeavy ? 9 : 6;
        const orbScale = eclipseHeavy ? 0.68 : 0.46;
        const sx = this.px + Math.cos(this.aim) * 20;
        const sy = this.py + Math.sin(this.aim) * 20;
        this.spawnPBullet({
          x: sx,
          y: sy,
          angle: this.aim,
          speed: 980,
          dmg: directDmg,
          r: orbR,
          life: 1.21,
          color,
          tex: 'orb',
          scaleX: orbScale,
          scaleY: orbScale,
          splashR,
          splashDmg,
          chain,
          orbHeavy: eclipseHeavy,
          source: 'primary',
        });
        if (splitEcho) {
          this.spawnPBullet({
            x: sx,
            y: sy,
            angle: this.aim,
            speed: 980,
            dmg: directDmg * 0.5,
            r: orbR,
            life: 1.21,
            color,
            tex: 'orb',
            scaleX: orbScale,
            scaleY: orbScale,
            splashR: splashR * 0.7,
            splashDmg: splashDmg * 0.5,
            chain: false,
            orbHeavy: eclipseHeavy,
            bonusShot: true,
            source: 'primary',
          });
        }
        if (eclipseHeavy) {
          this.fx.ring(sx, sy, 6, 28, color, 0.16, 0.55, 0, 2);
        }
        break;
      }
    }

    this.audio.shoot();
    const shortLightOrb = ship === 'eclipse' && !eclipseHeavy;
    this.fx.burst(mx, my, {
      count: this.fxCount(shortLightOrb ? 1 : 2),
      speedMin: 40,
      speedMax: 170,
      lifeMin: 0.05,
      lifeMax: shortLightOrb ? 0.09 : 0.13,
      sizeMin: 3,
      sizeMax: 7,
      colors: [0xffffff, color],
      angle: this.aim,
      spread: 0.6,
      drag: 3,
      endScale: 0.05,
    });
    if (ship === 'vanguard') {
      this.pvx -= Math.cos(this.aim) * 7;
      this.pvy -= Math.sin(this.aim) * 7;
    }
    this.fireCooldown = this.fireCooldownMax();
  }

  private orbImpactFx(b: PBullet): void {
    if (b.orbHeavy) {
      this.fx.ring(b.x, b.y, 8, 62, b.color, 0.2, 0.8, 0, 2.2);
      this.fx.ring(b.x, b.y, 4, 34, 0xffffff, 0.14, 0.6, 0, 1.8);
      this.fx.burst(b.x, b.y, {
        count: this.fxCount(10),
        speedMin: 70,
        speedMax: 300,
        lifeMin: 0.1,
        lifeMax: 0.26,
        sizeMin: 3,
        sizeMax: 8,
        colors: [0xffffff, b.color],
        drag: 2.5,
        endScale: 0.04,
      });
      this.shake = Math.max(this.shake, 1.6);
      this.audio.explode(0.28);
    } else {
      this.fx.burst(b.x, b.y, {
        count: this.fxCount(4),
        speedMin: 30,
        speedMax: 150,
        lifeMin: 0.06,
        lifeMax: 0.14,
        sizeMin: 2,
        sizeMax: 5,
        colors: [0xffffff, b.color],
        drag: 2.5,
        endScale: 0.04,
      });
    }
  }

  private addRibbon(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    life: number,
    width: number,
    dmg: number,
    color: number,
    slow: boolean,
    _jet: boolean,
  ): void {
    let r = this.ribbons.find((v) => !v.active);
    if (!r) {
      r = { active: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0, maxLife: 1, tick: 0, color: 0xffffff, width: 20, dmg: 0.3, slow: false };
      this.ribbons.push(r);
    }
    r.active = true;
    r.x1 = x1;
    r.y1 = y1;
    r.x2 = x2;
    r.y2 = y2;
    r.life = life;
    r.maxLife = life;
    r.tick = 0;
    r.color = color;
    r.width = width;
    r.dmg = dmg;
    r.slow = slow;
  }

  // -------------------------------------------------------------------------
  // Ship skills (explosive Q abilities)
  // -------------------------------------------------------------------------

  private clearEnemyBulletsAround(x: number, y: number, radius: number): void {
    const r2 = radius * radius;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy <= r2) {
        this.burstEnemyBullet(b);
        this.releaseEnemyBulletAt(i);
      }
    }
  }

  private pointInTriangle(
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
  ): boolean {
    const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
    const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
    const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
    const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
    const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
    return !(hasNeg && hasPos);
  }

  private clipSegmentToRect(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
  ): [number, number, number, number] | null {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const p = [-dx, dx, -dy, dy];
    const q = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];
    for (let i = 0; i < 4; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) return null;
      } else {
        const r = q[i] / p[i];
        if (p[i] < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return [x1 + dx * t0, y1 + dy * t0, x1 + dx * t1, y1 + dy * t1];
  }

  private arcTriangleVertices(cx: number, cy: number): Array<[number, number]> {
    const R = 145;
    return [
      [cx, cy - R],
      [cx + Math.cos(Math.PI / 6) * R, cy + Math.sin(Math.PI / 6) * R],
      [cx - Math.cos(Math.PI / 6) * R, cy + Math.sin(Math.PI / 6) * R],
    ];
  }

  private addSkillVisual(
    kind: SkillVisualKind,
    x: number,
    y: number,
    x2 = 0,
    y2 = 0,
    x3 = 0,
    y3 = 0,
    angle = 0,
    life = 0.2,
    color = 0xffffff,
    width = 2,
  ): void {
    this.skillVisuals.push({ kind, x, y, x2, y2, x3, y3, angle, life, maxLife: life, color, width });
    if (this.skillVisuals.length > 96) this.skillVisuals.splice(0, this.skillVisuals.length - 96);
  }

  private skillIsActive(): boolean {
    return this.skillCast !== null;
  }

  private beginSkillCast(
    kind: SkillKind,
    x: number,
    y: number,
    angle: number,
    duration: number,
  ): SkillCastState {
    this.skillCastSeq++;
    const cast: SkillCastState = {
      id: this.skillCastSeq,
      owner: this.snapshot.shipId,
      kind,
      phase: 'active',
      elapsed: 0,
      duration,
      hitUids: new Set<number>(),
      hitParts: new Set<number>(),
      x,
      y,
      ex: x,
      ey: y,
      angle,
      tick: 0,
      value: 0,
      value2: 0,
      targetEnemy: null,
      targetPart: null,
      targetUid: 0,
      targetPartUid: 0,
      lastX: x,
      lastY: y,
    };
    this.skillCast = cast;
    return cast;
  }

  private endSkillCast(cast?: SkillCastState): void {
    if (cast && this.skillCast && cast.id !== this.skillCast.id) return;
    for (const sh of this.skillShards) sh.active = false;
    this.skillCast = null;
  }

  private clearSkillState(): void {
    this.skillCast = null;
    for (const sh of this.skillShards) sh.active = false;
    this.skillVisuals.length = 0;
    this.siegePlates = 0;
    this.starBudget.clear();
    this.decoy.active = false;
    this.decoySprite.visible = false;
    this.veilTimer = 0;
    this.veilArmed = true;
    this.veilBurstPending = false;
    this.barrierTimer = 0;
    this.anchorTimer = 0;
    this.knotTimer = 0;
    this.skillDecoG.clear();
  }

  private acquireSkillShard(): SkillShard {
    let sh = this.skillShards.find((v) => !v.active);
    if (!sh) {
      sh = {
        active: false,
        x: 0,
        y: 0,
        tx: 0,
        ty: 0,
        angle: 0,
        speed: 0,
        life: 0,
        trailTimer: 0,
        targetEnemy: null,
        targetPart: null,
        targetUid: 0,
        targetPartUid: 0,
      };
      this.skillShards.push(sh);
    }
    sh.active = true;
    return sh;
  }

  // -------------------------------------------------------------------------
  // Vanguard — Starbreaker
  // -------------------------------------------------------------------------

  private castStarbreaker(): boolean {
    const color = COLORS.cyan;
    const cx = this.px;
    const cy = this.py;
    const R = 175;
    const cast = this.beginSkillCast('starbreaker', cx, cy, this.aim, 1.15);
    cast.phase = 'delay';
    cast.tick = 0.15;
    this.starBudget.clear();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const dx = e.x - cx;
      const dy = e.y - cy;
      if (Math.hypot(dx, dy) > R + e.r) continue;
      this.starBudget.set(e.uid, (this.starBudget.get(e.uid) ?? 0) + 6);
      this.damageEnemy(e, 6, dx, dy, { source: 'skill' }, false);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      const dx = p.x - cx;
      const dy = p.y - cy;
      if (Math.hypot(dx, dy) <= R + p.r) this.damagePart(p, 6, { source: 'skill' });
    }
    for (const e of this.enemies) {
      if (!e.active || e.isBoss || e.kind === 'dummy' || e.kind === 'echo') continue;
      const dx = e.x - cx;
      const dy = e.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      if (d > R + e.r) continue;
      e.vx += (dx / d) * 640;
      e.vy += (dy / d) * 640;
      e.x += (dx / d) * 24;
      e.y += (dy / d) * 24;
      e.slowT = Math.max(e.slowT, 0.45);
    }
    this.clearEnemyBulletsAround(cx, cy, 195);

    this.fx.ring(cx, cy, 12, R, color, 0.3, 0.88, 0, 2.2);
    this.fx.ring(cx, cy, 8, 118, 0xffffff, 0.24, 0.6, 0.02, 2);
    this.fx.burst(cx, cy, {
      count: this.fxCount(22),
      speedMin: 80,
      speedMax: 360,
      lifeMin: 0.12,
      lifeMax: 0.3,
      sizeMin: 3,
      sizeMax: 9,
      colors: [0xffffff, color],
      drag: 2.6,
      endScale: 0.04,
    });
    this.audio.skillStarbreaker();
    return true;
  }

  private launchStarbreakerShards(cast: SkillCastState): void {
    const color = COLORS.cyan;
    const cx = cast.x;
    const cy = cast.y;
    const candidates: Array<{
      enemy: EnemyRec | null;
      part: PartRec | null;
      uid: number;
      partUid: number;
      x: number;
      y: number;
      dist: number;
    }> = [];
    for (const e of this.enemies) {
      if (!e.active || e.kind === 'echo') continue;
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d <= 480) {
        candidates.push({ enemy: e, part: null, uid: e.uid, partUid: 0, x: e.x, y: e.y, dist: d });
      }
    }
    for (const p of this.parts) {
      if (!p.active) continue;
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d <= 480) {
        candidates.push({ enemy: null, part: p, uid: 0, partUid: p.uid, x: p.x, y: p.y, dist: d });
      }
    }
    candidates.sort((a, b) => a.dist - b.dist);
    const unique = candidates.slice(0, 8);
    const picks = unique.slice();
    for (const t of unique) {
      if (picks.length >= 8) break;
      picks.push(t);
    }

    for (let i = 0; i < 8; i++) {
      const sh = this.acquireSkillShard();
      const pick = picks[i] ?? null;
      const baseAngle = cast.angle + (i / 8) * TAU;
      const angle = pick ? Math.atan2(pick.y - cy, pick.x - cx) : baseAngle;
      const speed = pick ? 940 : 560;
      sh.x = cx + Math.cos(angle) * 18;
      sh.y = cy + Math.sin(angle) * 18;
      sh.tx = pick ? pick.x : sh.x + Math.cos(angle) * 120;
      sh.ty = pick ? pick.y : sh.y + Math.sin(angle) * 120;
      sh.angle = angle;
      sh.speed = speed;
      sh.life = pick ? 0.95 : 0.28;
      sh.trailTimer = 0;
      sh.targetEnemy = pick ? pick.enemy : null;
      sh.targetPart = pick ? pick.part : null;
      sh.targetUid = pick ? pick.uid : 0;
      sh.targetPartUid = pick ? pick.partUid : 0;
    }
    this.fx.ring(cx, cy, 18, 178, color, 0.26, 0.9, 0, 2.4);
    this.fx.ring(cx, cy, 10, 96, 0xffffff, 0.2, 0.65, 0.02, 2);
    this.fx.burst(cx, cy, {
      count: this.fxCount(24),
      speedMin: 120,
      speedMax: 460,
      lifeMin: 0.15,
      lifeMax: 0.34,
      sizeMin: 3,
      sizeMax: 9,
      colors: [0xffffff, color],
      drag: 2.2,
      endScale: 0.04,
    });
  }

  private updateStarbreakerShards(dt: number): void {
    const color = COLORS.cyan;
    for (const sh of this.skillShards) {
      if (!sh.active) continue;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.active = false;
        continue;
      }
      if (!sh.targetEnemy && !sh.targetPart) {
        sh.x += Math.cos(sh.angle) * sh.speed * dt;
        sh.y += Math.sin(sh.angle) * sh.speed * dt;
        continue;
      }
      let tx = sh.tx;
      let ty = sh.ty;
      let targetActive = false;
      let targetR = 16;
      if (sh.targetEnemy) {
        const e = sh.targetEnemy;
        if (e.active && e.uid === sh.targetUid) {
          tx = e.x;
          ty = e.y;
          targetR = e.r;
          targetActive = true;
        }
      } else if (sh.targetPart) {
        const p = sh.targetPart;
        if (p.active && p.uid === sh.targetPartUid) {
          tx = p.x;
          ty = p.y;
          targetR = p.r;
          targetActive = true;
        }
      }
      if (!targetActive) {
        sh.active = false;
        this.fx.burst(sh.x, sh.y, {
          count: this.fxCount(4),
          speedMin: 30,
          speedMax: 120,
          lifeMin: 0.08,
          lifeMax: 0.18,
          sizeMin: 2,
          sizeMax: 5,
          colors: [0xffffff, color],
          drag: 2.5,
          endScale: 0.04,
        });
        continue;
      }
      const desired = Math.atan2(ty - sh.y, tx - sh.x);
      sh.angle = lerpAngle(sh.angle, desired, 10 * dt);
      sh.x += Math.cos(sh.angle) * sh.speed * dt;
      sh.y += Math.sin(sh.angle) * sh.speed * dt;
      sh.trailTimer -= dt;
      if (sh.trailTimer <= 0) {
        sh.trailTimer = 0.022;
        this.fx.emit(
          sh.x - Math.cos(sh.angle) * 8 + rand(-2, 2),
          sh.y - Math.sin(sh.angle) * 8 + rand(-2, 2),
          -Math.cos(sh.angle) * 120 + rand(-30, 30),
          -Math.sin(sh.angle) * 120 + rand(-30, 30),
          Math.random() < 0.35 ? 0xffffff : color,
          7,
          0.18,
          { alpha: 0.55, drag: 2.2, sizeEnd: 0.04 },
        );
      }
      if (Math.hypot(tx - sh.x, ty - sh.y) <= targetR + 10) {
        if (sh.targetEnemy) {
          const e = sh.targetEnemy;
          if (e.active && e.uid === sh.targetUid) {
            const remaining = Math.max(0, 12 - (this.starBudget.get(e.uid) ?? 0));
            const dmg = Math.min(3, remaining);
            if (dmg > 0) {
              this.starBudget.set(e.uid, (this.starBudget.get(e.uid) ?? 0) + dmg);
              this.damageEnemy(e, dmg, e.x - this.px, e.y - this.py, { source: 'skill' }, false);
            }
          }
        } else if (sh.targetPart) {
          const p = sh.targetPart;
          if (p.active && p.uid === sh.targetPartUid) this.damagePart(p, 3, { source: 'skill' });
        }
        this.fx.hitSpark(sh.x, sh.y, color, sh.angle + Math.PI);
        this.fx.ring(sh.x, sh.y, 4, 38, color, 0.16, 0.8, 0, 2);
        this.fx.burst(sh.x, sh.y, {
          count: this.fxCount(10),
          speedMin: 80,
          speedMax: 320,
          lifeMin: 0.1,
          lifeMax: 0.24,
          sizeMin: 2.5,
          sizeMax: 7,
          colors: [0xffffff, color],
          drag: 2.4,
          endScale: 0.03,
        });
        this.addSkillVisual('diamond', tx, ty, 0, 0, 0, 0, 0, 0.2, color, 20);
        sh.active = false;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Kestrel — Flashwire
  // -------------------------------------------------------------------------

  private castFlashwire(): boolean {
    const color = 0xa8ff3d;
    const cx = this.px;
    const cy = this.py;
    const cast = this.beginSkillCast('flashwire', cx, cy, this.aim, 1.5);
    cast.ex = cx;
    cast.ey = cy;
    this.decoy.active = true;
    this.decoy.x = cx;
    this.decoy.y = cy;
    this.decoy.life = 1.5;
    this.decoySprite.tint = color;
    this.areaDamage(cx, cy, 95, 4, { source: 'skill' }, true);
    this.fx.ring(cx, cy, 8, 95, color, 0.26, 0.85, 0, 2);
    this.fx.burst(cx, cy, {
      count: this.fxCount(14),
      speedMin: 50,
      speedMax: 260,
      lifeMin: 0.14,
      lifeMax: 0.32,
      sizeMin: 3,
      sizeMax: 8,
      colors: [0xffffff, color],
      drag: 2.5,
      endScale: 0.04,
    });
    this.audio.skillFlashwire();
    return true;
  }

  private finishFlashwire(cast: SkillCastState): void {
    if (!this.skillCast || this.skillCast.id !== cast.id) return;
    const color = 0xa8ff3d;
    const x = cast.x;
    const y = cast.y;
    const R = 175;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const sparked = cast.hitUids.has(e.uid);
      const inBlast = Math.hypot(e.x - x, e.y - y) <= R + e.r;
      const dmg = Math.max(sparked ? 3 : 0, inBlast ? 7 : 0);
      if (dmg > 0) {
        const ex = e.x;
        const ey = e.y;
        const uid = e.uid;
        this.damageEnemy(e, dmg, ex - x, ey - y, { source: 'skill' }, false);
        this.addSkillVisual('diamond', ex, ey, 0, 0, 0, 0, 0, 0.24, color, inBlast ? 28 : 18);
        if (sparked) {
          this.fx.burst(ex, ey, {
            count: this.fxCount(8),
            speedMin: 60,
            speedMax: 280,
            lifeMin: 0.1,
            lifeMax: 0.24,
            sizeMin: 2.5,
            sizeMax: 7,
            colors: [0xffffff, color],
            drag: 2.5,
            endScale: 0.04,
          });
        }
        void uid;
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      const sparked = cast.hitParts.has(p.uid);
      const inBlast = Math.hypot(p.x - x, p.y - y) <= R + p.r;
      const dmg = Math.max(sparked ? 3 : 0, inBlast ? 7 : 0);
      if (dmg > 0) this.damagePart(p, dmg, { source: 'skill' });
    }
    this.clearEnemyBulletsAround(x, y, R);
    this.fx.ring(x, y, 12, R, color, 0.28, 0.9, 0, 2.3);
    this.fx.ring(x, y, 6, 86, 0xffffff, 0.22, 0.6, 0, 2);
    this.fx.burst(x, y, {
      count: this.fxCount(26),
      speedMin: 70,
      speedMax: 380,
      lifeMin: 0.16,
      lifeMax: 0.42,
      sizeMin: 3,
      sizeMax: 11,
      colors: [0xffffff, color],
      drag: 2.4,
      endScale: 0.04,
    });
    this.addSkillVisual('diamond', x, y, 0, 0, 0, 0, 0, 0.28, color, 34);
    for (const uid of cast.hitUids) {
      const e = this.enemies.find((v) => v.active && v.uid === uid);
      if (e) this.addSkillVisual('diamond', e.x, e.y, 0, 0, 0, 0, 0, 0.22, color, 20);
    }
    this.shake = Math.max(this.shake, 7);
    this.hitstop = Math.max(this.hitstop, 0.02);
    this.audio.skillFlashwireSnap();
    this.decoy.active = false;
    this.decoySprite.visible = false;
    this.endSkillCast(cast);
  }

  // -------------------------------------------------------------------------
  // Bastion — Siege Ram
  // -------------------------------------------------------------------------

  private castSiegeRam(): boolean {
    const dur = this.stats.spec === 'a' ? 5.0 : 3.0;
    const cast = this.beginSkillCast('siegeram', this.px, this.py, this.aim, dur);
    cast.phase = 'active';
    this.barrierTimer = dur;
    this.barrierAngle = this.aim;
    this.barrierHalf = this.stats.spec === 'b' ? 44 : 64;
    this.siegePlates = 0;
    this.barrierHitCd = 0;
    this.siegeSlamHit();
    this.siegeSlamFx();
    this.audio.skillSiegeRam();
    return true;
  }

  private siegeSlamHit(): void {
    const ax = this.aim;
    const half = Math.min(1.2, (this.barrierHalf * Math.PI) / 180 + 0.15);
    const R = 235;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.kind === 'dummy' || e.kind === 'echo') continue;
      const dx = e.x - this.px;
      const dy = e.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d > R + e.r) continue;
      if (Math.abs(angleDiff(Math.atan2(dy, dx), ax)) > half) continue;
      if (!e.isBoss) {
        const kb = e.kind === 'tank' ? 210 : 440;
        e.vx += (dx / d) * kb;
        e.vy += (dy / d) * kb;
      }
      this.damageEnemy(e, 4, dx, dy, { source: 'skill' }, false);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      const dx = p.x - this.px;
      const dy = p.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d > R + p.r) continue;
      if (Math.abs(angleDiff(Math.atan2(dy, dx), ax)) > half) continue;
      this.damagePart(p, 4, { source: 'skill' });
    }
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const dx = b.x - this.px;
      const dy = b.y - this.py;
      const d = Math.hypot(dx, dy) || 1;
      if (d <= R && Math.abs(angleDiff(Math.atan2(dy, dx), ax)) <= half + 0.25) {
        this.burstEnemyBullet(b);
        this.releaseEnemyBulletAt(i);
      }
    }
  }

  private siegeSlamFx(): void {
    const color = 0xffc14d;
    const ax = this.aim;
    const cx = this.px + Math.cos(ax) * 105;
    const cy = this.py + Math.sin(ax) * 105;
    this.fx.ring(cx, cy, 16, 190, color, 0.42, 0.9, 0, 2.4);
    this.fx.ring(cx, cy, 8, 120, 0xffffff, 0.35, 0.65, 0.04, 2);
    this.fx.explosion(cx, cy, color, 1.15);
    this.fx.burst(cx, cy, {
      count: this.fxCount(28),
      speedMin: 100,
      speedMax: 560,
      lifeMin: 0.2,
      lifeMax: 0.5,
      sizeMin: 4,
      sizeMax: 12,
      colors: [0xffffff, color, COLORS.orange],
      angle: ax,
      spread: Math.PI * 1.4,
      drag: 2.4,
      endScale: 0.04,
    });
    this.shake = Math.max(this.shake, 8);
    this.hitstop = Math.max(this.hitstop, 0.012);
  }

  private addSiegePlate(bulletX: number, bulletY: number): void {
    if (!this.skillCast || this.skillCast.kind !== 'siegeram' || this.skillCast.phase !== 'active') return;
    if (this.siegePlates >= 4) return;
    this.siegePlates++;
    this.audio.skillSiegePlate();
    this.fx.burst(bulletX, bulletY, {
      count: this.fxCount(5),
      speedMin: 40,
      speedMax: 220,
      lifeMin: 0.08,
      lifeMax: 0.2,
      sizeMin: 2.5,
      sizeMax: 6,
      colors: [0xffffff, 0xffc14d],
      drag: 2.5,
      endScale: 0.04,
    });
  }

  private releaseSiegeWall(): void {
    const cast = this.skillCast;
    if (!cast || cast.kind !== 'siegeram' || cast.phase !== 'active') return;
    const halfRad = (this.barrierHalf * Math.PI) / 180;
    const wallHalf = 108 * Math.sin(halfRad);
    const plates = clamp(this.siegePlates, 0, 4);
    cast.phase = 'releasing';
    cast.elapsed = 0;
    cast.duration = 0.5;
    cast.x = this.px;
    cast.y = this.py;
    cast.angle = this.barrierAngle;
    cast.value = wallHalf;
    cast.value2 = plates;
    cast.hitUids.clear();
    cast.hitParts.clear();
    this.barrierTimer = 0;
    this.siegePlates = 0;
    this.fx.ring(this.px, this.py, 80, 160, 0xffc14d, 0.24, 0.85, 0, 2.2);
    this.fx.burst(this.px + Math.cos(cast.angle) * 80, this.py + Math.sin(cast.angle) * 80, {
      count: this.fxCount(16),
      speedMin: 80,
      speedMax: 380,
      lifeMin: 0.12,
      lifeMax: 0.3,
      sizeMin: 3,
      sizeMax: 8,
      colors: [0xffffff, 0xffc14d],
      angle: cast.angle,
      spread: 1.6,
      drag: 2.4,
      endScale: 0.04,
    });
    this.audio.skillSiegeWallRelease();
  }

  private updateSiegeWall(cast: SkillCastState, dt: number): void {
    const prevElapsed = cast.elapsed;
    cast.elapsed += dt;
    const P = 650;
    const T = 0.5;
    const d0 = clamp(prevElapsed / T, 0, 1) * P;
    const d1 = clamp(cast.elapsed / T, 0, 1) * P;
    const fx = Math.cos(cast.angle);
    const fy = Math.sin(cast.angle);
    const sx = -fy;
    const sy = fx;
    const half = cast.value;
    const dmg = 8 + cast.value2;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || cast.hitUids.has(e.uid)) continue;
      const rx = e.x - cast.x;
      const ry = e.y - cast.y;
      const fwd = rx * fx + ry * fy;
      const lat = Math.abs(rx * sx + ry * sy);
      if (lat > half + e.r || fwd + e.r < d0 || fwd - e.r > d1) continue;
      cast.hitUids.add(e.uid);
      const hx = cast.x + fx * fwd;
      const hy = cast.y + fy * fwd;
      this.damageEnemy(e, dmg, fx, fy, { source: 'skill' }, false);
      this.fx.burst(hx, hy, {
        count: this.fxCount(12),
        speedMin: 70,
        speedMax: 360,
        lifeMin: 0.12,
        lifeMax: 0.28,
        sizeMin: 3,
        sizeMax: 8,
        colors: [0xffffff, 0xffc14d, 0xff6a3d],
        angle: cast.angle,
        spread: Math.PI * 1.6,
        drag: 2.4,
        endScale: 0.04,
      });
      this.fx.ring(hx, hy, 6, 46, 0xffc14d, 0.16, 0.8, 0, 2);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active || cast.hitParts.has(p.uid)) continue;
      const rx = p.x - cast.x;
      const ry = p.y - cast.y;
      const fwd = rx * fx + ry * fy;
      const lat = Math.abs(rx * sx + ry * sy);
      if (lat > half + p.r || fwd + p.r < d0 || fwd - p.r > d1) continue;
      cast.hitParts.add(p.uid);
      this.damagePart(p, dmg, { source: 'skill' });
    }
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const rx = b.x - cast.x;
      const ry = b.y - cast.y;
      const fwd = rx * fx + ry * fy;
      const lat = Math.abs(rx * sx + ry * sy);
      if (lat <= half + b.r && fwd >= d0 - 10 && fwd <= d1 + 10) {
        this.burstEnemyBullet(b);
        this.releaseEnemyBulletAt(i);
      }
    }
    if (cast.elapsed >= T) {
      const ex = cast.x + fx * P;
      const ey = cast.y + fy * P;
      this.fx.burst(ex, ey, {
        count: this.fxCount(16),
        speedMin: 80,
        speedMax: 360,
        lifeMin: 0.14,
        lifeMax: 0.34,
        sizeMin: 3,
        sizeMax: 9,
        colors: [0xffffff, 0xffc14d],
        drag: 2.4,
        endScale: 0.04,
      });
      this.fx.ring(ex, ey, 8, 70, 0xffc14d, 0.18, 0.7, 0, 2);
      this.addSkillVisual(
        'slash',
        cast.x + fx * 0 - sx * half,
        cast.y + fy * 0 - sy * half,
        ex - sx * half,
        ey - sy * half,
        0,
        0,
        0,
        0.26,
        0xffc14d,
        3,
      );
      this.addSkillVisual(
        'slash',
        cast.x + sx * half,
        cast.y + sy * half,
        ex + sx * half,
        ey + sy * half,
        0,
        0,
        0,
        0.26,
        0xffc14d,
        3,
      );
      this.endSkillCast(cast);
    }
  }

  // -------------------------------------------------------------------------
  // Specter — Deathmark
  // -------------------------------------------------------------------------

  private findDeathmarkTarget(): {
    enemy: EnemyRec | null;
    part: PartRec | null;
    x: number;
    y: number;
    uid: number;
    partUid: number;
  } | null {
    const cx = this.aimCursorX;
    const cy = this.aimCursorY;
    let bestEnemy: EnemyRec | null = null;
    let bestEnemyD = 120.01;
    for (const e of this.enemies) {
      if (!e.active || e.kind === 'echo') continue;
      if (e.isBoss && e.bossId === 'choir' && e.bState === 90) continue;
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d <= 120 && d < bestEnemyD) {
        bestEnemyD = d;
        bestEnemy = e;
      }
    }
    let bestPart: PartRec | null = null;
    let bestPartD = 120.01;
    for (const p of this.parts) {
      if (!p.active) continue;
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d <= 120 && d < bestPartD) {
        bestPartD = d;
        bestPart = p;
      }
    }
    if (bestPart && (!bestEnemy || bestPartD <= bestEnemyD + 20)) {
      return { enemy: null, part: bestPart, x: bestPart.x, y: bestPart.y, uid: 0, partUid: bestPart.uid };
    }
    if (bestEnemy) {
      return { enemy: bestEnemy, part: null, x: bestEnemy.x, y: bestEnemy.y, uid: bestEnemy.uid, partUid: 0 };
    }
    return null;
  }

  private castDeathmark(): boolean {
    const target = this.findDeathmarkTarget();
    if (!target) {
      this.skillMissX = this.aimCursorX;
      this.skillMissY = this.aimCursorY;
      this.skillMissTimer = 0.24;
      return false;
    }
    const color = COLORS.violet;
    const cast = this.beginSkillCast('deathmark', target.x, target.y, this.aim, 1.2);
    cast.targetEnemy = target.enemy;
    cast.targetPart = target.part;
    cast.targetUid = target.uid;
    cast.targetPartUid = target.partUid;
    cast.lastX = target.x;
    cast.lastY = target.y;
    this.veilTimer = 1.2;
    this.veilArmed = false;
    this.veilBurstPending = false;
    this.iframes = Math.max(this.iframes, 0.15);
    for (const e of this.enemies) {
      if (e.active && e.kind === 'leech' && e.leechState === 2) {
        e.leechState = 3;
        e.leechTimer = 2.0;
      }
    }
    this.audio.skillDeathmark();
    if (target.enemy) {
      const e = target.enemy;
      this.damageEnemy(e, 4, e.x - this.px, e.y - this.py, { source: 'skill' }, false);
      if (!e.active) {
        this.finishDeathmark(cast);
        return true;
      }
    } else if (target.part) {
      const p = target.part;
      this.damagePart(p, 4, { source: 'skill' });
      if (!p.active) {
        this.finishDeathmark(cast);
        return true;
      }
    }
    this.fx.ring(target.x, target.y, 12, 48, color, 0.22, 0.8, 0, 2);
    this.fx.burst(target.x, target.y, {
      count: this.fxCount(10),
      speedMin: 40,
      speedMax: 200,
      lifeMin: 0.12,
      lifeMax: 0.3,
      sizeMin: 2.5,
      sizeMax: 7,
      colors: [0xffffff, color],
      drag: 2.6,
      endScale: 0.04,
    });
    return true;
  }

  private finishDeathmark(cast: SkillCastState): void {
    if (!this.skillCast || this.skillCast.id !== cast.id) return;
    const color = COLORS.violet;
    const tx = cast.lastX;
    const ty = cast.lastY;
    if (cast.targetEnemy) {
      const e = cast.targetEnemy;
      if (e.active && e.uid === cast.targetUid) {
        this.damageEnemy(e, 8, e.x - this.px, e.y - this.py, { source: 'skill' }, false);
      }
    } else if (cast.targetPart) {
      const p = cast.targetPart;
      if (p.active && p.uid === cast.targetPartUid) this.damagePart(p, 8, { source: 'skill' });
    }
    const a1 = cast.angle + Math.PI / 4;
    const a2 = cast.angle - Math.PI / 4;
    const halfLen = 180;
    const cuts = [a1, a2];
    const cutHit = (x: number, y: number, r: number): boolean => {
      for (const a of cuts) {
        const x1 = tx + Math.cos(a) * halfLen;
        const y1 = ty + Math.sin(a) * halfLen;
        const x2 = tx - Math.cos(a) * halfLen;
        const y2 = ty - Math.sin(a) * halfLen;
        if (pointSegDist(x, y, x1, y1, x2, y2).d <= 24 + r) return true;
      }
      return false;
    };
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      if (cast.targetEnemy && e.uid === cast.targetUid) continue;
      if (!cutHit(e.x, e.y, e.r)) continue;
      if (cast.hitUids.has(e.uid)) continue;
      cast.hitUids.add(e.uid);
      const ex = e.x;
      const ey = e.y;
      this.damageEnemy(e, 5, ex - tx, ey - ty, { source: 'skill' }, false);
      this.fx.hitSpark(ex, ey, color, Math.random() * TAU);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      if (cast.targetPart && p.uid === cast.targetPartUid) continue;
      if (!cutHit(p.x, p.y, p.r)) continue;
      if (cast.hitParts.has(p.uid)) continue;
      cast.hitParts.add(p.uid);
      this.damagePart(p, 5, { source: 'skill' });
    }
    for (const a of cuts) {
      this.addSkillVisual(
        'slash',
        tx + Math.cos(a) * halfLen,
        ty + Math.sin(a) * halfLen,
        tx - Math.cos(a) * halfLen,
        ty - Math.sin(a) * halfLen,
        0,
        0,
        0,
        0.28,
        0xffffff,
        4.5,
      );
      this.addSkillVisual(
        'slash',
        tx + Math.cos(a) * halfLen,
        ty + Math.sin(a) * halfLen,
        tx - Math.cos(a) * halfLen,
        ty - Math.sin(a) * halfLen,
        0,
        0,
        0,
        0.34,
        color,
        8,
      );
    }
    this.addSkillVisual('diamond', tx, ty, 0, 0, 0, 0, 0, 0.24, color, 46);
    this.fx.burst(tx, ty, {
      count: this.fxCount(24),
      speedMin: 80,
      speedMax: 460,
      lifeMin: 0.14,
      lifeMax: 0.38,
      sizeMin: 3,
      sizeMax: 10,
      colors: [0xffffff, color],
      drag: 2.3,
      endScale: 0.04,
    });
    this.fx.ring(tx, ty, 8, 90, color, 0.22, 0.85, 0, 2.2);
    this.shake = Math.max(this.shake, 9);
    this.hitstop = Math.max(this.hitstop, 0.018);
    this.audio.skillDeathmarkFinish();
    this.veilTimer = 0;
    this.veilArmed = true;
    this.endSkillCast(cast);
  }

  // -------------------------------------------------------------------------
  // Hive — Arc Foundry
  // -------------------------------------------------------------------------

  private castArcFoundry(): boolean {
    const color = COLORS.mint;
    const dur = this.stats.spec === 'b' ? 6.0 : 4.0;
    const R = 145;
    const halfBase = Math.cos(Math.PI / 6) * R;
    const minDX = -halfBase;
    const maxDX = halfBase;
    const minDY = -R;
    const maxDY = R * 0.5;
    const margin = 14;
    const minCX = this.bx0 + margin - minDX;
    const maxCX = this.bx1 - margin - maxDX;
    const minCY = this.by0 + margin - minDY;
    const maxCY = this.by1 - margin - maxDY;
    const cx = minCX <= maxCX ? clamp(this.aimCursorX, minCX, maxCX) : (this.bx0 + this.bx1) / 2;
    const cy = minCY <= maxCY ? clamp(this.aimCursorY, minCY, maxCY) : (this.by0 + this.by1) / 2;
    const cast = this.beginSkillCast('arcfoundry', cx, cy, this.aim, dur);
    cast.tick = 1.0;
    this.anchorTimer = dur;
    this.anchorX = cx;
    this.anchorY = cy;
    const verts = this.arcTriangleVertices(cx, cy);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.kind === 'echo') continue;
      if (!this.pointInTriangle(e.x, e.y, verts[0][0], verts[0][1], verts[1][0], verts[1][1], verts[2][0], verts[2][1])) continue;
      this.damageEnemy(e, 5, e.x - cx, e.y - cy, { source: 'skill' }, false);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      if (!this.pointInTriangle(p.x, p.y, verts[0][0], verts[0][1], verts[1][0], verts[1][1], verts[2][0], verts[2][1])) continue;
      this.damagePart(p, 5, { source: 'skill' });
    }
    for (let i = 0; i < 3; i++) {
      this.fx.ring(verts[i][0], verts[i][1], 8, 58, color, 0.24, 0.85, i * 0.07, 2);
      this.fx.burst(verts[i][0], verts[i][1], {
        count: this.fxCount(7),
        speedMin: 40,
        speedMax: 200,
        lifeMin: 0.12,
        lifeMax: 0.26,
        sizeMin: 2.5,
        sizeMax: 7,
        colors: [0xffffff, color],
        drag: 2.6,
        endScale: 0.04,
      });
    }
    this.audio.skillArcFoundry();
    return true;
  }

  private arcFoundryPulse(cast: SkillCastState): void {
    const color = COLORS.mint;
    const verts = this.arcTriangleVertices(cast.x, cast.y);
    const inside: EnemyRec[] = [];
    for (const e of this.enemies) {
      if (!e.active || e.kind === 'echo') continue;
      if (this.pointInTriangle(e.x, e.y, verts[0][0], verts[0][1], verts[1][0], verts[1][1], verts[2][0], verts[2][1])) {
        inside.push(e);
      }
    }
    const focus = this.hiveFocusUid;
    inside.sort((a, b) => {
      const af = a.uid === focus ? 0 : 1;
      const bf = b.uid === focus ? 0 : 1;
      if (af !== bf) return af - bf;
      return (
        Math.hypot(a.x - cast.x, a.y - cast.y) - Math.hypot(b.x - cast.x, b.y - cast.y)
      );
    });
    const picked = inside.slice(0, 5);
    for (let i = 0; i < picked.length; i++) {
      const e = picked[i];
      if (!e.active) continue;
      const ex = e.x;
      const ey = e.y;
      const v = verts[i % 3];
      this.addSkillVisual('arc', v[0], v[1], ex, ey, 0, 0, 0, 0.2, color, 2.4);
      this.damageEnemy(e, 2, ex - cast.x, ey - cast.y, { source: 'skill' }, false);
      this.fx.hitSpark(ex, ey, color, Math.random() * TAU);
    }
    this.audio.skillArcFoundryPulse();
  }

  private arcFoundryFinal(cast: SkillCastState): void {
    const color = COLORS.mint;
    const verts = this.arcTriangleVertices(cast.x, cast.y);
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.kind === 'echo') continue;
      if (!this.pointInTriangle(e.x, e.y, verts[0][0], verts[0][1], verts[1][0], verts[1][1], verts[2][0], verts[2][1])) continue;
      this.damageEnemy(e, 6, e.x - cast.x, e.y - cast.y, { source: 'skill' }, false);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      if (!this.pointInTriangle(p.x, p.y, verts[0][0], verts[0][1], verts[1][0], verts[1][1], verts[2][0], verts[2][1])) continue;
      this.damagePart(p, 6, { source: 'skill' });
    }
    this.addSkillVisual('triCollapse', cast.x, cast.y, 0, 0, 0, 0, 0, 0.22, 0xffffff, 3);
    this.fx.ring(cast.x, cast.y, 10, 180, color, 0.32, 0.9, 0, 2.4);
    this.fx.ring(cast.x, cast.y, 6, 96, 0xffffff, 0.26, 0.65, 0, 2);
    this.fx.burst(cast.x, cast.y, {
      count: this.fxCount(30),
      speedMin: 80,
      speedMax: 420,
      lifeMin: 0.16,
      lifeMax: 0.4,
      sizeMin: 3,
      sizeMax: 10,
      colors: [0xffffff, color],
      drag: 2.4,
      endScale: 0.04,
    });
    this.shake = Math.max(this.shake, 10);
    this.hitstop = Math.max(this.hitstop, 0.02);
    this.audio.skillArcFoundryCollapse();
    this.anchorTimer = 0;
    this.endSkillCast(cast);
  }

  // -------------------------------------------------------------------------
  // Eclipse — Binary Crush
  // -------------------------------------------------------------------------

  private castBinaryCrush(): boolean {
    const color = 0xff4fd8;
    const specA = this.stats.spec === 'a';
    const startOffset = specA ? 240 * 1.3 : 240;
    const dur = specA ? 0.5 : 1.0;
    const cx = clamp(this.aimCursorX, this.bx0 + 6, this.bx1 - 6);
    const cy = clamp(this.aimCursorY, this.by0 + 6, this.by1 - 6);
    const angle = this.aim;
    const cast = this.beginSkillCast('binarycrush', cx, cy, angle, dur);
    cast.value = startOffset;
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const sx = -fy;
    const sy = fx;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const rx = e.x - cx;
      const ry = e.y - cy;
      const along = rx * fx + ry * fy;
      const lat = rx * sx + ry * sy;
      if (Math.abs(along) <= 150 + e.r && Math.abs(lat) <= e.r + 8) {
        cast.hitUids.add(e.uid);
        const ex = e.x;
        const ey = e.y;
        this.damageEnemy(e, 5, ex - cx, ey - cy, { source: 'skill' }, false);
        this.fx.hitSpark(ex, ey, color, Math.random() * TAU);
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      const rx = p.x - cx;
      const ry = p.y - cy;
      const along = rx * fx + ry * fy;
      const lat = rx * sx + ry * sy;
      if (Math.abs(along) <= 150 + p.r && Math.abs(lat) <= p.r + 8) {
        cast.hitParts.add(p.uid);
        this.damagePart(p, 5, { source: 'skill' });
      }
    }
    this.fx.ring(cx, cy, 8, 70, color, 0.22, 0.8, 0, 2);
    this.fx.burst(cx, cy, {
      count: this.fxCount(12),
      speedMin: 40,
      speedMax: 200,
      lifeMin: 0.12,
      lifeMax: 0.28,
      sizeMin: 2.5,
      sizeMax: 7,
      colors: [0xffffff, color],
      drag: 2.5,
      endScale: 0.04,
    });
    this.audio.skillBinaryCrush();
    return true;
  }

  private updateBinaryCrush(cast: SkillCastState, dt: number): void {
    const color = 0xff4fd8;
    const prevElapsed = cast.elapsed;
    cast.elapsed += dt;
    const p0 = clamp(prevElapsed / cast.duration, 0, 1);
    const p1 = clamp(cast.elapsed / cast.duration, 0, 1);
    const off0 = cast.value * (1 - p0);
    const off1 = cast.value * (1 - p1);
    const cx = cast.x;
    const cy = cast.y;
    const fx = Math.cos(cast.angle);
    const fy = Math.sin(cast.angle);
    const sx = -fy;
    const sy = fx;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const rx = e.x - cx;
      const ry = e.y - cy;
      const along = rx * fx + ry * fy;
      const lat = rx * sx + ry * sy;
      if (Math.abs(along) > 150 + e.r) continue;
      const absLat = Math.abs(lat);
      if (!e.isBoss && e.kind !== 'dummy' && e.kind !== 'echo' && absLat <= cast.value + e.r) {
        const step = clamp(-lat, -320 * dt, 320 * dt);
        e.x = clamp(e.x + sx * step, this.bx0 + 8, this.bx1 - 8);
        e.y = clamp(e.y + sy * step, this.by0 + 8, this.by1 - 8);
      }
      if (!cast.hitUids.has(e.uid)) {
        const seamTouch = absLat <= e.r + 8;
        const frontTouch = absLat + e.r >= off1 && absLat - e.r <= off0;
        if (seamTouch || frontTouch) {
          cast.hitUids.add(e.uid);
          const ex = e.x;
          const ey = e.y;
          this.damageEnemy(e, 5, ex - cx, ey - cy, { source: 'skill' }, false);
          this.fx.hitSpark(ex, ey, color, Math.random() * TAU);
          this.addSkillVisual('slash', ex - sx * 26, ey - sy * 26, ex + sx * 26, ey + sy * 26, 0, 0, 0, 0.14, color, 2);
        }
      }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active || cast.hitParts.has(p.uid)) continue;
      const rx = p.x - cx;
      const ry = p.y - cy;
      const along = rx * fx + ry * fy;
      const lat = rx * sx + ry * sy;
      if (Math.abs(along) > 150 + p.r) continue;
      const absLat = Math.abs(lat);
      const seamTouch = absLat <= p.r + 8;
      const frontTouch = absLat + p.r >= off1 && absLat - p.r <= off0;
      if (seamTouch || frontTouch) {
        cast.hitParts.add(p.uid);
        this.damagePart(p, 5, { source: 'skill' });
      }
    }
    if (p1 >= 1) {
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active) continue;
        const rx = e.x - cx;
        const ry = e.y - cy;
        const along = Math.abs(rx * fx + ry * fy);
        const lat = Math.abs(rx * sx + ry * sy);
        if (along <= 150 + e.r && lat <= 50 + e.r) {
          this.damageEnemy(e, 8, e.x - cx, e.y - cy, { source: 'skill' }, false);
        }
      }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        if (!p.active) continue;
        const rx = p.x - cx;
        const ry = p.y - cy;
        const along = Math.abs(rx * fx + ry * fy);
        const lat = Math.abs(rx * sx + ry * sy);
        if (along <= 150 + p.r && lat <= 50 + p.r) {
          this.damagePart(p, 8, { source: 'skill' });
        }
      }
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        const rx = b.x - cx;
        const ry = b.y - cy;
        const along = Math.abs(rx * fx + ry * fy);
        const lat = Math.abs(rx * sx + ry * sy);
        if (along <= 150 + b.r && lat <= 50 + b.r) {
          this.burstEnemyBullet(b);
          this.releaseEnemyBulletAt(i);
        }
      }
      const hx1 = cx - fx * 150;
      const hy1 = cy - fy * 150;
      const hx2 = cx + fx * 150;
      const hy2 = cy + fy * 150;
      this.addSkillVisual('slash', hx1, hy1, hx2, hy2, 0, 0, 0, 0.26, color, 10);
      this.addSkillVisual('slash', hx1, hy1, hx2, hy2, 0, 0, 0, 0.3, 0xffffff, 3);
      const debrisCount = Math.max(4, Math.round(18 * clamp(this.options.fxDensity, 0.2, 1)));
      for (let k = 0; k < debrisCount; k++) {
        const along = rand(-148, 148);
        const dir = k % 2 === 0 ? 1 : -1;
        const px = cx + fx * along + sx * dir * rand(6, 44);
        const py = cy + fy * along + sy * dir * rand(6, 44);
        this.fx.emit(
          px,
          py,
          sx * dir * rand(120, 360) + fx * rand(-60, 60),
          sy * dir * rand(120, 360) + fy * rand(-60, 60),
          k % 3 === 0 ? 0xffffff : color,
          rand(3, 8),
          rand(0.16, 0.38),
          { alpha: 0.9, drag: 2.3, sizeEnd: 0.04 },
        );
      }
      this.fx.ring(cx, cy, 10, 110, color, 0.25, 0.9, 0, 2.2);
      this.fx.ring(cx, cy, 6, 70, 0xffffff, 0.22, 0.65, 0, 2);
      this.shake = Math.max(this.shake, 12);
      this.hitstop = Math.max(this.hitstop, 0.022);
      this.audio.skillBinaryCrushHit();
      this.endSkillCast(cast);
    }
  }

  /** Phase Dash impact: small hulls are destroyed, tank/boss hulls take heavy damage (> orb damage). */
  private resolveDashImpacts(fromX: number, fromY: number): void {
    const color = this.classic ? COLORS.cyan : this.stats.primaryColor;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.kind === 'dummy' || e.kind === 'echo' || this.dashHitUids.has(e.uid)) continue;
      const seg = pointSegDist(e.x, e.y, fromX, fromY, this.px, this.py);
      if (seg.d > e.r + HIT_R + 2) continue;
      this.dashHitUids.add(e.uid);
      const ex = e.x;
      const ey = e.y;
      const er = e.r;
      const heavy = e.isBoss || e.kind === 'tank';
      const dmg = heavy ? 14 : 999;
      this.damageEnemy(e, dmg, ex - this.px, ey - this.py, { source: 'assist' }, false);
      this.fx.ring(ex, ey, 10, Math.max(48, er * 2.6), COLORS.amber, 0.28, 0.8);
      this.fx.burst(ex, ey, {
        count: this.fxCount(heavy ? 12 : 7),
        speedMin: 80,
        speedMax: heavy ? 380 : 260,
        lifeMin: 0.14,
        lifeMax: 0.34,
        sizeMin: 3,
        sizeMax: 9,
        colors: [0xffffff, color, COLORS.amber],
        drag: 2.6,
        endScale: 0.04,
      });
      this.shake = Math.max(this.shake, heavy ? 7 : 3);
      this.hitstop = Math.max(this.hitstop, heavy ? 0.025 : 0.012);
      if (heavy) {
        this.fx.explosion(ex, ey, color, 0.85);
        this.audio.explode(0.55);
      }
    }
  }

  private castSkill(): boolean {
    if (this.classic || this.skillIsActive()) return false;
    let ok = false;
    switch (this.snapshot.shipId) {
      case 'vanguard':
        ok = this.castStarbreaker();
        break;
      case 'kestrel':
        ok = this.castFlashwire();
        break;
      case 'bastion':
        ok = this.castSiegeRam();
        break;
      case 'specter':
        ok = this.castDeathmark();
        break;
      case 'hive':
        ok = this.castArcFoundry();
        break;
      case 'eclipse':
        ok = this.castBinaryCrush();
        break;
    }
    if (ok) {
      this.skillCooldown = this.effectiveSkillCd();
      this.skillReadyNotified = false;
      this.updateHudView();
    }
    return ok;
  }

  private updateSkillCast(dt: number): void {
    for (let i = this.skillVisuals.length - 1; i >= 0; i--) {
      const v = this.skillVisuals[i];
      v.life -= dt;
      if (v.life <= 0) this.skillVisuals.splice(i, 1);
    }
    if (this.skillMissTimer > 0) this.skillMissTimer = Math.max(0, this.skillMissTimer - dt);
    const cast = this.skillCast;
    if (!cast) return;

    if (cast.kind === 'starbreaker') {
      cast.elapsed += dt;
      if (cast.phase === 'delay' && cast.elapsed >= cast.tick) {
        cast.phase = 'active';
        this.launchStarbreakerShards(cast);
      }
      if (cast.phase === 'active') this.updateStarbreakerShards(dt);
      const anyShard = this.skillShards.some((s) => s.active);
      if (cast.phase === 'active' && !anyShard) {
        this.endSkillCast(cast);
      } else if (cast.elapsed >= cast.duration) {
        this.endSkillCast(cast);
      }
      return;
    }

    if (cast.kind === 'flashwire') {
      const color = 0xa8ff3d;
      cast.elapsed += dt;
      const prevX = cast.ex;
      const prevY = cast.ey;
      const curX = this.px;
      const curY = this.py;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active || cast.hitUids.has(e.uid)) continue;
        const dNow = pointSegDist(e.x, e.y, cast.x, cast.y, curX, curY).d;
        const dPrev = pointSegDist(e.x, e.y, cast.x, cast.y, prevX, prevY).d;
        if (Math.min(dNow, dPrev) <= 24 + e.r) {
          cast.hitUids.add(e.uid);
          const ex = e.x;
          const ey = e.y;
          this.damageEnemy(e, 5, ex - cast.x, ey - cast.y, { source: 'skill' }, false);
          this.fx.hitSpark(ex, ey, color, Math.atan2(ey - cast.y, ex - cast.x));
          this.addSkillVisual('diamond', ex, ey, 0, 0, 0, 0, 0, 0.2, color, 18);
        }
      }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        if (!p.active || cast.hitParts.has(p.uid)) continue;
        const dNow = pointSegDist(p.x, p.y, cast.x, cast.y, curX, curY).d;
        const dPrev = pointSegDist(p.x, p.y, cast.x, cast.y, prevX, prevY).d;
        if (Math.min(dNow, dPrev) <= 24 + p.r) {
          cast.hitParts.add(p.uid);
          this.damagePart(p, 5, { source: 'skill' });
          this.fx.hitSpark(p.x, p.y, color, Math.atan2(p.y - cast.y, p.x - cast.x));
        }
      }
      cast.ex = curX;
      cast.ey = curY;
      this.decoy.life = Math.max(0, cast.duration - cast.elapsed);
      if (cast.elapsed >= cast.duration) this.finishFlashwire(cast);
      return;
    }

    if (cast.kind === 'siegeram') {
      if (cast.phase === 'active') {
        cast.elapsed += dt;
        this.barrierTimer = Math.max(0, cast.duration - cast.elapsed);
        if (this.stats.spec === 'a') {
          this.barrierAngle = lerpAngle(this.barrierAngle, this.aim, 2.6 * dt);
        } else {
          this.barrierAngle = this.aim;
        }
        if (cast.elapsed >= cast.duration || this.barrierTimer <= 0) this.releaseSiegeWall();
      } else if (cast.phase === 'releasing') {
        this.updateSiegeWall(cast, dt);
      }
      return;
    }

    if (cast.kind === 'deathmark') {
      cast.elapsed += dt;
      let alive = false;
      if (cast.targetEnemy) {
        const e = cast.targetEnemy;
        if (e.active && e.uid === cast.targetUid) {
          alive = true;
          cast.lastX = e.x;
          cast.lastY = e.y;
        }
      } else if (cast.targetPart) {
        const p = cast.targetPart;
        if (p.active && p.uid === cast.targetPartUid) {
          alive = true;
          cast.lastX = p.x;
          cast.lastY = p.y;
        }
      }
      cast.x = cast.lastX;
      cast.y = cast.lastY;
      this.veilTimer = alive ? Math.max(0, cast.duration - cast.elapsed) : 0;
      if (!alive || cast.elapsed >= cast.duration) {
        this.finishDeathmark(cast);
      }
      return;
    }

    if (cast.kind === 'arcfoundry') {
      cast.elapsed += dt;
      this.anchorTimer = Math.max(0, cast.duration - cast.elapsed);
      if (cast.elapsed >= cast.duration) {
        this.arcFoundryFinal(cast);
        return;
      }
      while (cast.elapsed >= cast.tick && cast.tick < cast.duration) {
        cast.tick += 1;
        this.arcFoundryPulse(cast);
      }
      return;
    }

    if (cast.kind === 'binarycrush') {
      this.updateBinaryCrush(cast, dt);
    }
  }


  private aimCursorX = 0;
  private aimCursorY = 0;

  // -------------------------------------------------------------------------
  // Cores & Ultimates
  // -------------------------------------------------------------------------

  private activateCore(): void {
    const ship = this.snapshot.shipId;
    const name = SHIPS[ship].coreName;
    const wasActive = this.coreTimer > 0;
    this.coreDuration = this.effectiveCoreDuration();
    this.coreTimer = this.coreDuration;
    this.coreWarned = false;
    this.coresCollected++;
    this.tutCoreCollected = true;
    if (ship === 'hive' && !wasActive) {
      // Replication: two temporary drones.
      this.acquireDrone(false, true, 2);
      this.acquireDrone(false, true, 3);
    }
    this.audio.core();
    this.toast(wasActive ? `${name.toUpperCase()} REFRESHED` : `${name.toUpperCase()} ONLINE`, 'cyan', 1600);
    this.flash('nova');
    this.fx.ring(this.px, this.py, 18, 120, this.stats.primaryColor, 0.45, 0.9, 0, 2.5);
    this.fx.burst(this.px, this.py, { count: this.fxCount(22), speedMin: 60, speedMax: 320, lifeMin: 0.25, lifeMax: 0.55, sizeMin: 4, sizeMax: 11, colors: [0xffffff, this.stats.primaryColor, this.stats.accent], drag: 2.5 });
  }

  private onCoreExpired(): void {
    const ship = this.snapshot.shipId;
    if (ship === 'hive') {
      for (const d of this.drones) {
        if (d.active && d.temp) d.active = false;
      }
    }
    this.toast(`${SHIPS[ship].coreName.toUpperCase()} OFFLINE`, 'amber', 1100);
    this.updateHudView();
  }

  private castUlt(): void {
    const ship = this.snapshot.shipId;
    if (!this.classic) {
      if (this.snapshot.ultMode !== 'infinite') this.charge = 0;
      this.chargeReadyNotified = false;
    } else {
      this.charge = 0;
      this.novaReadyNotified = false;
    }
    this.ultsCast++;
    this.ultCastId++;
    const castId = this.ultCastId;
    this.ultHitsCurrent.clear();

    if (this.classic || ship === 'vanguard') {
      this.castNova(castId);
      return;
    }

    switch (ship) {
      case 'kestrel': {
        // Skywrite: three parallel lanes along aim, swept by invulnerable echoes.
        this.skyCastId = castId;
        this.skyActive = true;
        this.skyX = this.px;
        this.skyY = this.py;
        this.skyAngle = this.aim;
        this.skySweeps.length = 0;
        this.iframes = Math.max(this.iframes, 0.6);
        const px = Math.cos(this.aim + Math.PI / 2);
        const py = Math.sin(this.aim + Math.PI / 2);
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 74;
          this.skySweeps.push({
            x: this.px + px * off,
            y: this.py + py * off,
            angle: this.aim,
            dist: -180 - i * 120,
            hitUids: [],
            castId,
            speed: 1050,
            maxDist: 980,
            dmg: 3.8,
          });
        }
        this.fx.ring(this.px, this.py, 16, 140, 0xa8ff3d, 0.35, 0.85);
        this.audio.nova();
        break;
      }
      case 'bastion': {
        // Citadel: stationary dome 6 s.
        this.domeActive = true;
        this.domeX = this.px;
        this.domeY = this.py;
        this.domeTimer = 6.0;
        this.domePulse = 0.35;
        this.domeRadius = 150;
        this.domeCastId = castId;
        this.fx.ring(this.px, this.py, 18, 150, 0xffc14d, 0.5, 0.95, 0, 2.4);
        this.fx.ring(this.px, this.py, 12, 130, 0xffffff, 0.4, 0.7, 0.06, 2);
        this.shake = Math.max(this.shake, 14);
        this.audio.nova();
        break;
      }
      case 'specter': {
        // Zero Line: wide piercing beam follows aim for 3 s at limited turn speed.
        this.zeroCastId = castId;
        this.zeroActive = true;
        this.zeroTimer = 3.0;
        this.zeroAngle = this.aim;
        this.zeroTick = 0;
        this.fx.ring(this.px, this.py, 16, 120, this.stats.primaryColor, 0.4, 0.9);
        this.shake = Math.max(this.shake, 10);
        this.audio.nova();
        break;
      }
      case 'hive': {
        // Cloudburst: six assault drones orbit for 6 s.
        this.cloudCastId = castId;
        this.cloudburstTimer = 6.0;
        // Keep permanent drones; add assault drones up to six total.
        let assaultCount = 0;
        for (const d of this.drones) {
          if (d.active) {
            if (d.assault) assaultCount++;
            d.phase = Math.random() * TAU;
          }
        }
        let idx = 0;
        while (assaultCount < 6) {
          const d = this.acquireDrone(true, true, idx + 2);
          d.temp = true;
          d.phase = (assaultCount / 6) * TAU;
          assaultCount++;
          idx++;
        }
        this.fx.ring(this.px, this.py, 18, 150, this.stats.primaryColor, 0.45, 0.9);
        this.audio.nova();
        break;
      }
      case 'eclipse': {
        // Singularity at cursor.
        this.singCastId = castId;
        this.singActive = true;
        this.singX = clamp(this.aimCursorX, this.bx0 + 20, this.bx1 - 20);
        this.singY = clamp(this.aimCursorY, this.by0 + 20, this.by1 - 20);
        this.singTimer = 3.0;
        this.singTick = 0;
        this.singRadius = 155;
        this.fx.ring(this.singX, this.singY, 10, this.singRadius, this.stats.primaryColor, 0.5, 0.9);
        this.audio.nova();
        break;
      }
    }
    this.hoverTime = 0;
  }

  private castNova(castId: number): void {
    const ship = this.snapshot.shipId;
    let R = 390;
    let dmg = 16;
    if (!this.classic && ship === 'vanguard') {
      if (this.stats.spec === 'a') {
        R *= 1.25;
        dmg *= 0.8;
      } else if (this.stats.spec === 'b') {
        R *= 0.8;
        dmg *= 1.35;
      }
    }
    this.iframes = Math.max(this.iframes, 0.95);
    this.slowTimer = 0.5;
    this.shake = Math.max(this.shake, 24);
    const color = this.classic ? 0x7df6ff : this.stats.primaryColor;
    this.fx.ring(this.px, this.py, 24, R, color, 0.62, 1, 0, 3);
    this.fx.ring(this.px, this.py, 12, R * 0.78, 0xffffff, 0.46, 0.8, 0.06, 3);
    this.fx.ring(this.px, this.py, 8, R * 1.08, 0x4fa8ff, 0.75, 0.45, 0.12, 2.4);
    this.fx.burst(this.px, this.py, {
      count: this.fxCount(70),
      speedMin: 180,
      speedMax: 760,
      lifeMin: 0.3,
      lifeMax: 0.85,
      sizeMin: 4,
      sizeMax: 16,
      colors: [0xffffff, color, COLORS.cyan, 0x2a7bff],
      drag: 3,
      endScale: 0.05,
    });
    this.flash('nova');
    this.audio.nova();

    this.areaDamage(this.px, this.py, R, dmg, { source: 'ult', castId }, true);
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      const dx = b.x - this.px;
      const dy = b.y - this.py;
      const rr = R + 20;
      if (dx * dx + dy * dy <= rr * rr) {
        this.burstEnemyBullet(b);
        this.releaseEnemyBulletAt(i);
      }
    }
    this.finishUltCast(castId);
  }

  private noteUltHit(castId: number, uid: number): void {
    if (castId === this.ultCastId && uid > 0) this.ultHitsCurrent.add(uid);
  }

  private finishUltCast(castId: number): void {
    if (castId !== this.ultCastId) return;
    if (this.ultHitsCurrent.size > this.ultMaxHits) this.ultMaxHits = this.ultHitsCurrent.size;
  }

  /** Radius damage to enemies and destructible boss parts. */
  private areaDamage(x: number, y: number, R: number, dmg: number, ctx: DamageCtx, fromCenter: boolean, hitSet?: Set<number>, excludeUid = 0): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.uid === excludeUid) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const rr = R + e.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      if (hitSet && hitSet.has(e.uid)) continue;
      if (ctx.source === 'ult') this.noteUltHit(ctx.castId ?? 0, e.uid);
      this.damageEnemy(e, dmg, fromCenter ? dx : -dx, fromCenter ? dy : -dy, ctx, false);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const rr = R + p.r;
      if (dx * dx + dy * dy <= rr * rr) {
        this.damagePart(p, dmg, ctx);
      }
    }
  }

  // =========================================================================
  // DRONES
  // =========================================================================

  private updateDronesFire(dt: number): void {
    if (this.snapshot.shipId !== 'hive' || this.classic) return;
    const anchor = this.anchorTimer > 0;
    const followSlower = anchor === false && this.stats.spec === 'b';
    const color = this.stats.primaryColor;
    for (const d of this.drones) {
      if (!d.active) continue;
      d.phase += dt * (d.assault ? 2.4 : 1.5);
      if (d.assault) {
        // Assault drones orbit the pilot.
        const a = d.phase + 0.4;
        const tx = this.px + Math.cos(a) * 82;
        const ty = this.py + Math.sin(a) * 82;
        const k = 1 - Math.exp(-10 * dt);
        d.x += (tx - d.x) * k;
        d.y += (ty - d.y) * k;
      } else if (anchor) {
        const a = d.phase;
        const tx = this.anchorX + Math.cos(a) * 46;
        const ty = this.anchorY + Math.sin(a) * 46;
        const k = 1 - Math.exp(-8 * dt);
        d.x += (tx - d.x) * k;
        d.y += (ty - d.y) * k;
      } else {
        const a = d.phase;
        const tx = this.px + Math.cos(a) * 58;
        const ty = this.py + Math.sin(a) * 58;
        const k = 1 - Math.exp(-8 * dt);
        d.x += (tx - d.x) * k;
        d.y += (ty - d.y) * k;
      }

      d.fireTimer -= dt;
      if (d.fireTimer > 0) continue;
      const range = d.assault ? 480 : anchor ? 640 : 550;
      const target = this.droneTarget(d, range);
      if (!target) {
        d.fireTimer = 0.04;
        continue;
      }
      const marked = !d.assault && this.hiveFocusUid !== 0 && target.uid === this.hiveFocusUid;
      let interval = d.assault || anchor ? 0.24 : 0.34;
      if (marked) interval *= 0.8;
      if (followSlower && !d.assault) interval *= 1.25;
      d.fireTimer = interval * rand(0.92, 1.08);
      const ang = Math.atan2(target.y - d.y, target.x - d.x) + (Math.random() - 0.5) * (marked ? 0.025 : 0.08);
      const dmg = d.assault ? 0.95 : anchor ? 1 : 0.9;
      const b = this.spawnPBullet({
        x: d.x,
        y: d.y,
        angle: ang,
        speed: 940,
        dmg,
        r: 4,
        life: 1.0,
        color,
        scaleX: 0.36,
        scaleY: 0.36,
        source: d.assault ? 'ult' : 'drone',
        castId: d.assault ? this.cloudCastId : 0,
      });
      void b;
    }
  }

  private droneTarget(d: DroneRec, range: number): { x: number; y: number; uid: number } | null {
    // Assault drones spread across nearby enemies, converging on a lone boss.
    let best: EnemyRec | null = null;
    let bestScore = -Infinity;
    const focus = this.hiveFocusUid;
    const candidates: Array<{ e: EnemyRec; dist: number }> = [];
    for (const e of this.enemies) {
      if (!e.active || e.kind === 'echo' || e.kind === 'dummy') continue;
      const dist = Math.hypot(e.x - d.x, e.y - d.y);
      if (dist > range) continue;
      candidates.push({ e, dist });
    }
    if (candidates.length === 0) {
      // Parts are valid targets when no enemy is nearby.
      let bestPart: PartRec | null = null;
      let bd = range;
      for (const p of this.parts) {
        if (!p.active) continue;
        const dist = Math.hypot(p.x - d.x, p.y - d.y);
        if (dist < bd) {
          bd = dist;
          bestPart = p;
        }
      }
      if (bestPart) return { x: bestPart.x, y: bestPart.y, uid: 0 };
      return null;
    }
    if (d.assault && candidates.length > 1) {
      // Spread by phase among candidates near the player.
      const idx = Math.abs(Math.floor(d.phase * 3.3)) % candidates.length;
      const picked = candidates[idx];
      return { x: picked.e.x, y: picked.e.y, uid: picked.e.uid };
    }
    if (focus > 0) {
      const f = candidates.find((c) => c.e.uid === focus);
      if (f) return { x: f.e.x, y: f.e.y, uid: f.e.uid };
    }
    for (const c of candidates) {
      const score = -c.dist + (c.e.isBoss ? 120 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = c.e;
      }
    }
    if (!best) return null;
    return { x: best.x, y: best.y, uid: best.uid };
  }

  // =========================================================================
  // SCENARIO SETUP
  // =========================================================================

  private resetScenarioPools(): void {
    for (const p of this.parts) {
      p.active = false;
      p.sprite.visible = false;
    }
    this.parts.length = 0;
    for (const r of this.ribbons) r.active = false;
    this.ribbons.length = 0;
    for (const d of this.drones) d.active = false;
    this.drones.length = 0;
    for (const i of this.ice) {
      i.active = false;
      if (i.sprite.parent) i.sprite.parent.removeChild(i.sprite);
      i.sprite.destroy();
    }
    this.ice.length = 0;
    this.vents.length = 0;
    this.pulls.length = 0;
    this.linkNodes.length = 0;
    this.skySweeps.length = 0;
    this.delayedShots.length = 0;
    this.spawnQueue.length = 0;
    this.formationPending.length = 0;
    this.pulseList.length = 0;
    this.stageResults.length = 0;
    this.remainingHuntRespawns = 0;
  }

  private remainingHuntRespawns = 0;

  private initWaves(): void {
    const snap = this.snapshot;
    this.wavePlanOverride = snap.waves ?? null;
    this.wave = 0;
    this.waveActive = false;
    this.intermission = 0.8;
    this.waveHpMul = 1;
    this.waveSpeedMul = 1;
    this.waveEliteChance = 0;
    this.curPlan = null;
    this.lastDraftWave = 0;
    this.pendingDraftCheck = false;
    this.waveStartNumber = 1;
    this.coreSpawnTimer = 24;
    this.coreSpawnTimer = 24;
    this.scriptedCoreIdx = 0;
    if (this.modifiersCrosswind) {
      const a = this.hazardRng.range(0, TAU);
      this.windX = Math.cos(a) * 1;
      this.windY = Math.sin(a) * 1;
    }
    if (snap.mode === 'classic') {
      this.waveTotal = 0;
      this.startWave(1);
      return;
    }
    if (snap.mode === 'daily') {
      this.waveTotal = 5;
      this.waveStartNumber = 1;
      this.banner('DAILY SIGNAL', `WAVE 1 / 5 · ${DAILY_MODIFIERS[snap.daily?.modifier ?? 'close_orbit'].name.toUpperCase()}`, 'stage');
      return;
    }
    if (snap.mode === 'evolved') {
      this.waveTotal = 0;
      this.waveStartNumber = 1;
      return;
    }
    // Freestyle waves / swarm / custom
    const f = snap.freestyle;
    if (f) {
      this.waveStartNumber = f.startingWave;
      if (f.length === 'endless') this.waveTotal = 0;
      else this.waveTotal = waveCountForLength(f.length);
    }
  }

  private get modifiersCrosswind(): boolean {
    return this.snapshot.modifiers.crosswind;
  }

  private initMission(): void {
    this.mission = MISSION_MAP[this.snapshot.missionId ?? ''] ?? MISSIONS[0];
    this.stageIndex = 0;
    this.stageTime = 0;
    this.stagePhase = 'idle';
    this.stageDelay = 0.8;
    this.stageComplete = false;
    this.pulsesFired = [];
    this.pulseList = [];
    this.formationIndex = 0;
    this.formationActive = false;
    this.formationGap = 0.6;
    this.formationClearedPending = false;
    this.currentFormation = null;
    this.huntSpawned = [];
    this.huntTargetsTotal = 0;
    this.huntTimeLimit = 0;
    this.linkNodes = [];
    this.linkNodeTime = 4;
    this.holdDuration = 0;
    this.relayVisible = false;
    this.relayHp = 0;
    this.relayMax = 0;
    this.relayMin = 99;
    this.stageResults = [];
    const scripted = this.mission.scriptedCores;
    this.coreSpawnTimer = scripted && scripted.length > 0 ? scripted[0] : 24;
    this.scriptedCoreIdx = 0;
    this.waveTotal = 0;
    if (this.modifiersCrosswind) {
      const a = this.hazardRng.range(0, TAU);
      this.windX = Math.cos(a);
      this.windY = Math.sin(a);
    }
    this.banner(this.mission.id + ' · ' + this.mission.name.toUpperCase(), stageLabel(this.mission.stages[0]).toUpperCase(), 'stage');
  }

  private initRange(): void {
    this.spawnDummy();
    this.coreSpawnTimer = this.snapshot.isTestFlight ? 12 : 9999;
  }

  private initBossLab(): void {
    const bl = this.snapshot.bossLab;
    this.coreSpawnTimer = 20;
    if (!bl) return;
    this.stageDelay = 0.6;
    this.mission = null;
    // Defer boss spawn until first active step for correct intro banner.
    this.spawnQueue = [{ kind: 'boss', boss: bl.boss, bossPhase: bl.phase, bossHpMul: 1, delay: 0.9 }];
    this.bossWaveActive = true;
    this.bossSpawnedForStage = false;
    this.waveActive = true;
  }

  private initBossRush(): void {
    this.bossList = this.snapshot.bossRush?.bosses ?? [...BOSS_ORDER];
    this.bossIndex = 0;
    this.gateIndex = 0;
    this.bossSplits = [];
    this.bossRushCleared = false;
    this.waveTotal = 0;
    this.coreSpawnTimer = 24;
    this.openGate();
  }

  private openGate(): void {
    const id = this.bossList[this.gateIndex];
    if (!id) return;
    this.phase = 'gate';
    this.gate = {
      bossName: BOSSES[id].name,
      bossSubtitle: BOSSES[id].subtitle,
      index: this.gateIndex,
      total: this.bossList.length,
      splits: [...this.bossSplits],
    };
    this.gateIndex++;
    this.audio.setBossPhrase(null);
    this.audio.waveStart(true);
  }

  private startBossRushFight(): void {
    const idx = this.gate ? this.gate.index : this.gateIndex - 1;
    const id = this.bossList[idx];
    this.phase = 'active';
    this.gate = null;
    this.freshInput();
    // Reset temporary effects and skills; keep charge and hull.
    this.clearTemporaryEffectsForBossKill();
    if (!id) return;
    this.bossWaveActive = true;
    this.waveActive = true;
    this.bossSplitStart = this.activeTime;
    this.spawnBossById(id, 1, 1);
    this.audio.waveStart(true);
    this.banner(BOSSES[id].name, `${idx + 1} / ${this.bossList.length} · ${BOSSES[id].subtitle.toUpperCase()}`, 'boss');
    this.skyCastId = 0;
    this.updateHudView();
  }

  // =========================================================================
  // DIRECTOR
  // =========================================================================

  private startWave(n: number): void {
    // Classic original wave start.
    this.wave = n;
    this.waveReached = Math.max(this.waveReached, n);
    this.waveActive = true;
    this.spawnQueue = this.buildClassicWave(n);
    const isBoss = n % 5 === 0;
    this.bossWaveActive = isBoss;
    if (isBoss) {
      this.banner('WARDEN', `WAVE ${n} // BOSS INCOMING`, 'boss');
    } else {
      const subs = ['INCOMING', 'HOSTILES DETECTED', 'HOLD THE LINE', 'ADAPT OR DIE', 'PRESSURE RISING', 'NO MERCY'];
      const sub = n === 1 ? 'INCOMING' : subs[(n + 1) % subs.length];
      this.banner(`WAVE ${n}`, sub, 'normal');
      this.audio.waveStart(false);
    }
  }

  private buildClassicWave(wave: number): SpawnOrder[] {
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
      const affordable = available.filter((k) => k.cost <= budget && !(k.kind === 'tank' && tanks >= maxTanks));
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

  private makePlanForWave(n: number): WavePlan {
    const snap = this.snapshot;
    if (snap.mode === 'daily' && snap.waves) {
      const p = snap.waves.find((w) => w.wave === n) ?? snap.waves[snap.waves.length - 1];
      return p;
    }
    if (snap.mode === 'evolved') {
      const bossWave = n % 5 === 0;
      const block = Math.max(1, Math.floor(n / 5));
      if (bossWave) {
        const boss = BOSS_ORDER[(block - 1) % BOSS_ORDER.length];
        return {
          wave: n,
          kind: 'boss',
          boss,
          bossPhase: 1,
          budget: 0,
          density: 1,
          speedMul: Math.min(1.25, 1 + n * 0.01),
          hpMul: 1 + Math.max(0, block - 1) * 0.14,
          roster: ['grunt', 'darter'],
          eliteChance: 0,
          shardMult: 1,
        };
      }
      const roster: EnemyKind[] = ['grunt'];
      if (n >= 2) roster.push('darter');
      if (n >= 3) roster.push('shooter');
      if (n >= 4) roster.push('raider');
      if (n >= 5) roster.push('tank');
      if (n >= 6) roster.push('mirror');
      if (n >= 7) roster.push('leech');
      if (n >= 8) roster.push('echo');
      const late = Math.max(0, n - 24);
      const density = Math.min(1.75, 1 + late * 0.025) * (1 + Math.min(0.35, (n - 1) * 0.012));
      const eliteChance = Math.min(0.4, Math.max(0, (n - 5) * 0.022) + late * 0.012);
      const hpMul = 1 + (n > 25 ? (n - 25) * 0.035 : 0);
      return {
        wave: n,
        kind: 'normal',
        budget: (7 + n * 3.4) * density,
        density,
        speedMul: Math.min(1.22, 1 + Math.max(0, n - 2) * 0.011),
        hpMul,
        roster,
        eliteChance,
        shardMult: 1,
      };
    }
    // Freestyle waves
    const f = snap.freestyle;
    const roster = (f?.roster ?? ['grunt', 'darter']).filter((k) => k !== 'boss' && k !== 'dummy');
    const startWave = f?.startingWave ?? 1;
    const rel = Math.max(0, n - startWave);
    const density = f?.density ?? 1;
    return {
      wave: n,
      kind: 'normal',
      budget: (7 + n * 3.4) * density,
      density,
      speedMul: (f?.enemySpeed ?? 1) * Math.min(1.2, 1 + rel * 0.01),
      hpMul: 1 + rel * 0.045,
      roster: roster.length ? roster : ['grunt'],
      eliteChance: f?.preset === 'swarm' ? 0.06 : 0.04,
      shardMult: 1,
    };
  }

  private buildPlanQueue(plan: WavePlan): SpawnOrder[] {
    const q: SpawnOrder[] = [];
    if (plan.kind === 'boss') {
      let gap = 1.4;
      q.push({ kind: 'boss', boss: plan.boss ?? 'warden', bossPhase: plan.bossPhase ?? 1, bossHpMul: plan.hpMul, delay: gap });
      gap = 0.5;
      const block = Math.max(1, Math.floor(plan.wave / 5));
      const escorts = 2 + Math.min(6, block);
      for (let i = 0; i < escorts; i++) {
        q.push({
          kind: i % 2 === 0 ? 'darter' : 'grunt',
          delay: gap,
          hpMul: 1 + Math.max(0, block - 1) * 0.12,
          speedMul: plan.speedMul,
        });
        gap = 0.42 * (this.snapshot.modifiers.doubleTime ? 0.7 : 1);
      }
      return q;
    }
    const weights: Record<string, number> = {
      grunt: 4,
      darter: 2.5,
      shooter: 1.8,
      tank: 1.1,
      raider: 1.3,
      mirror: 1.3,
      leech: 1.2,
      echo: 1.0,
    };
    const costs: Record<string, number> = {
      grunt: 1,
      darter: 1.5,
      shooter: 2.5,
      tank: 4.5,
      raider: 2,
      mirror: 2.4,
      leech: 2,
      echo: 0.5,
    };
    const roster = plan.roster.filter((k) => k !== 'boss' && k !== 'dummy');
    const kinds = (roster.length ? roster : (['grunt'] as EnemyKind[])).map((kind) => ({
      kind,
      cost: costs[kind] ?? 1.5,
      weight: weights[kind] ?? 1.2,
    }));
    const wave = plan.wave;
    let budget = plan.budget;
    let gap = wave <= 1 ? 1.15 : 0.82;
    const dtMul = this.snapshot.modifiers.doubleTime ? 0.65 : 1;
    const baseInterval = Math.max(0.26, 0.78 - wave * 0.018) * dtMul;
    let tanks = 0;
    const maxTanks = Math.max(1, Math.floor(wave / 4));
    const maxQ = plan.density > 1.5 ? 85 : 75;
    while (budget >= 1 && q.length < maxQ) {
      const affordable = kinds.filter((k) => k.cost <= budget && !(k.kind === 'tank' && tanks >= maxTanks));
      if (affordable.length === 0) break;
      let totalW = 0;
      for (const k of affordable) totalW += k.weight;
      let r = this.encRng.next() * totalW;
      let pick = affordable[0];
      for (const k of affordable) {
        r -= k.weight;
        if (r <= 0) {
          pick = k;
          break;
        }
      }
      let cluster = 1;
      if (pick.kind === 'grunt') cluster = 2 + Math.floor(this.encRng.next() * 3);
      else if (pick.kind === 'darter') cluster = 1 + Math.floor(this.encRng.next() * 3);
      else if (pick.kind === 'echo') cluster = 1 + Math.floor(this.encRng.next() * 3);
      const maxByBudget = Math.max(1, Math.floor(budget / pick.cost));
      cluster = Math.min(cluster, maxByBudget, maxQ - q.length);
      let elite: EliteTrait | null = null;
      if (pick.kind !== 'echo' && plan.eliteChance > 0 && this.encRng.next() < plan.eliteChance) {
        elite = this.encRng.next() < 0.5 ? 'armor' : 'speed';
      }
      for (let i = 0; i < cluster; i++) {
        q.push({
          kind: pick.kind,
          delay: i === 0 ? gap : 0.18 * dtMul,
          elite: i === 0 ? elite : null,
          hpMul: plan.hpMul,
          speedMul: plan.speedMul,
        });
        budget -= pick.cost;
      }
      if (pick.kind === 'tank') tanks++;
      gap = baseInterval + this.encRng.range(0.12, 0.45) * dtMul;
    }
    return q;
  }

  private startPlanWave(n: number): void {
    const plan = this.makePlanForWave(n);
    this.curPlan = plan;
    this.wave = n;
    this.waveReached = Math.max(this.waveReached, n);
    this.waveActive = true;
    this.waveHpMul = plan.hpMul;
    this.waveSpeedMul = plan.speedMul;
    this.waveEliteChance = plan.eliteChance;
    this.bossWaveActive = plan.kind === 'boss';
    this.spawnQueue = this.buildPlanQueue(plan);
    if (plan.kind === 'boss') {
      const boss = plan.boss ?? 'warden';
      this.banner(BOSSES[boss].name, `${plan.title ?? `WAVE ${n}`} // BOSS INCOMING`, 'boss');
    } else {
      const isDaily = this.snapshot.mode === 'daily';
      const title = plan.title ?? (isDaily ? `SIGNAL ${n}` : `WAVE ${n}`);
      const subs = ['INCOMING', 'HOSTILES DETECTED', 'HOLD THE LINE', 'ADAPT OR DIE', 'PRESSURE RISING', 'NO MERCY'];
      const sub = isDaily ? 'HOLD THE SIGNAL' : n === 1 || n === (this.snapshot.freestyle?.startingWave ?? 1) ? 'INCOMING' : subs[(n + 1) % subs.length];
      this.banner(title, sub, 'normal');
      this.audio.waveStart(false);
    }
  }

  private processSpawnQueue(dt: number): void {
    while (this.spawnQueue.length > 0) {
      const first = this.spawnQueue[0];
      first.delay -= dt;
      if (first.delay > 0) break;
      const isBoss = first.kind === 'boss';
      const mandatory = isBoss || first.required === true || first.targeted === true;
      const cap = MAX_ENEMIES + (mandatory ? 8 : 0);
      if (this.enemies.length >= cap) break;
      this.spawnQueue.shift();
      if (isBoss) {
        if (first.boss) this.spawnBossById(first.boss, first.bossHpMul ?? 1, first.bossPhase ?? 1);
        else this.spawnBossClassic();
      } else {
        this.spawnEnemy(first.kind, {
          mini: first.mini === true,
          elite: first.elite ?? null,
          tx: first.tx,
          ty: first.ty,
          spread: first.spread,
          required: first.required === true,
          targeted: first.targeted === true,
          lane: first.lane ?? null,
          guardRaider: first.guardRaider === true,
          hpMul: first.hpMul,
          speedMul: first.speedMul,
        });
      }
    }
  }

  private updateDirector(dt: number): void {
    // Spawn queue for waves, mission pulses, etc.
    if (this.spawnQueue.length > 0) this.processSpawnQueue(dt);

    const snap = this.snapshot;
    if (this.phase !== 'active') return;

    if (snap.mode === 'classic') {
      // Classic wave flow handled in updateDirectorPost.
      return;
    }
    if (this.classic || this.isRange()) {
      // target range: respawn dummy
      if (this.isRange() && this.dummyRespawn > 0) {
        this.dummyRespawn -= dt;
        if (this.dummyRespawn <= 0) {
          this.respawnDummy();
        }
      }
      return;
    }

    if (snap.scenario === 'mission') {
      this.updateMissionDirector(dt);
      return;
    }
    if (snap.scenario === 'bosslab') {
      if (this.spawnQueue.length === 0 && !this.bossSpawnedForStage && this.enemies.length === 0) {
        // spawn handled via queue; nothing else
      }
      return;
    }
    if (snap.scenario === 'bossrush') {
      return;
    }
    // Wave playlists: evolved / daily / freestyle waves
    if (snap.scenario === 'daily' || snap.scenario === 'waves') {
      if (snap.scenario === 'daily' && snap.mode === 'daily' && this.wave === 0 && this.intermission > 0) {
        this.intermission -= dt;
        if (this.intermission <= 0) this.startPlanWave(1);
        return;
      }
      if (snap.scenario === 'daily' && this.wave === 0) {
        this.startPlanWave(1);
        return;
      }
      if (this.snapshot.mode === 'evolved' && this.wave === 0) {
        this.intermission -= dt;
        if (this.intermission <= 0) this.startPlanWave(1);
        return;
      }
      if (this.snapshot.mode === 'freestyle' && this.wave === 0) {
        this.intermission -= dt;
        if (this.intermission <= 0) this.startPlanWave(this.waveStartNumber);
        return;
      }
      if (!this.waveActive) {
        this.intermission -= dt;
        if (this.intermission <= 0) {
          if (this.waveTotal > 0 && this.waveCleared >= this.waveTotal) {
            // Completion handled in post
          } else {
            const next = this.wave + 1;
            this.startPlanWave(next);
          }
        }
      }
    }
  }

  private isRange(): boolean {
    return this.snapshot.scenario === 'range';
  }

  private updateDirectorPost(dt: number): void {
    if (this.phase !== 'active') return;
    const snap = this.snapshot;

    if (snap.mode === 'classic') {
      if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
        this.waveActive = false;
        const isBossWave = this.wave % 5 === 0;
        const bonus = 250 * this.wave * (isBossWave ? 2 : 1);
        this.score += bonus;
        this.waveCleared++;
        this.audio.waveClear();
        this.toast(`WAVE ${this.wave} CLEARED  +${bonus}`, 'mint', 1800);
        this.fx.ring(this.px, this.py, 30, 300, COLORS.mint, 0.8, 0.5, 0, 2.5);
        this.intermission = 2.4;
      }
      if (!this.waveActive) {
        this.intermission -= dt;
        if (this.intermission <= 0) this.startWave(this.wave + 1);
      }
      return;
    }

    if (snap.scenario === 'mission') {
      this.updateMissionPost(dt);
      return;
    }
    if (snap.scenario === 'bosslab') {
      if (this.bossSpawnedForStage && !this.enemies.some((e) => e.active && e.isBoss)) {
        this.finishRun(true, 'complete', 'Boss defeated.');
      }
      return;
    }
    if (snap.scenario === 'bossrush') {
      this.updateBossRushPost();
      return;
    }

    // Wave playlists
    if (snap.scenario === 'waves' || snap.scenario === 'daily') {
      if (!this.waveActive) return;
      const alive = this.enemies.some((e) => e.active && e.kind !== 'echo');
      if (this.spawnQueue.length === 0 && !alive) {
        // Wave cleared.
        this.waveActive = false;
        this.waveCleared++;
        const clearedWave = this.wave;
        // Clean remaining echoes quietly.
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (e.active) {
            this.fx.burst(e.x, e.y, { count: 4, speedMin: 20, speedMax: 120, lifeMin: 0.15, lifeMax: 0.3, sizeMin: 3, sizeMax: 7, colors: [0xffffff, e.color], drag: 2.5 });
            this.releaseEnemy(e);
            this.enemies.splice(i, 1);
          }
        }
        const isFinal = this.waveTotal > 0 && this.waveCleared >= this.waveTotal;
        if (isFinal) {
          // Victory!
          const reason = snap.mode === 'daily' ? 'Daily signal decoded.' : 'All waves cleared.';
          this.finishRun(true, 'complete', reason);
          return;
        }
        this.audio.waveClear();
        this.toast(`WAVE ${clearedWave} CLEARED`, 'mint', 1500);
        this.fx.ring(this.px, this.py, 30, 300, COLORS.mint, 0.7, 0.45, 0, 2.5);
        if (snap.mode === 'evolved') {
          const blocks = Math.floor(this.waveCleared / 5);
          this.blocksCleared = blocks;
          const draftEvery = snap.augmentDraftEvery;
          if (draftEvery > 0 && clearedWave % draftEvery === 0) {
            this.openDraft();
            return;
          }
        }
        this.intermission = snap.modifiers.doubleTime ? 1.7 : 2.4;
      }
    }
  }

  // =========================================================================
  // EVOLVED DRAFT
  // =========================================================================

  private openDraft(): void {
    this.draftSerial++;
    const legal = AUGMENT_ORDER.filter((id) => (this.augments[id] ?? 0) < AUGMENTS[id].cap);
    const chosen: AugmentId[] = [];
    const pool = [...legal];
    if (this.draftSerial === 1) {
      const survival = pool.filter((id) => AUGMENTS[id].survival);
      if (survival.length > 0) {
        const pick = survival[Math.floor(this.draftRng.next() * survival.length)];
        chosen.push(pick);
        pool.splice(pool.indexOf(pick), 1);
      }
    }
    while (chosen.length < 3 && pool.length > 0) {
      const idx = Math.floor(this.draftRng.next() * pool.length);
      chosen.push(pool[idx]);
      pool.splice(idx, 1);
    }
    const options: DraftOptionView[] = chosen.map((id) => ({
      id,
      kind: 'augment',
      name: AUGMENTS[id].name,
      desc: AUGMENTS[id].desc,
      icon: AUGMENTS[id].icon,
      count: this.augments[id] ?? 0,
      cap: AUGMENTS[id].cap,
    }));
    if (options.length < 3 && this.hp < this.maxHp) {
      options.push({ id: 'repair', kind: 'repair', name: 'Emergency Repair', desc: 'Restore 1 hull immediately.', icon: '+' });
    }
    if (options.length < 3 && this.charge < NOVA_MAX) {
      options.push({ id: 'charge', kind: 'charge', name: 'Capacitor Burst', desc: 'Gain +25 ultimate charge immediately.', icon: '⚡' });
    }
    this.draftOptions = options;
    this.phase = 'draft';
    this.hintText = null;
    this.audio.draft();
    this.freshInput();
    this.updateHudView();
  }

  // =========================================================================
  // ENEMY SPAWNING
  // =========================================================================

  private arenaCx(): number {
    return (this.bx0 + this.bx1) / 2;
  }

  private arenaCy(): number {
    return (this.by0 + this.by1) / 2;
  }

  private edgeSpawn(margin = 70): { x: number; y: number } {
    if (this.classic) {
      const w = this.w;
      const h = this.h;
      const side = (Math.random() * 4) | 0;
      if (side === 0) return { x: rand(w * 0.08, w * 0.92), y: -margin };
      if (side === 1) return { x: w + margin, y: rand(h * 0.08, h * 0.92) };
      if (side === 2) return { x: rand(w * 0.08, w * 0.92), y: h + margin };
      return { x: -margin, y: rand(h * 0.08, h * 0.92) };
    }
    const bw = this.boundsW;
    const bh = this.boundsH;
    const side = Math.floor(this.encRng.next() * 4) % 4;
    if (side === 0) return { x: this.bx0 + this.encRng.range(bw * 0.08, bw * 0.92), y: this.by0 - margin };
    if (side === 1) return { x: this.bx1 + margin, y: this.by0 + this.encRng.range(bh * 0.08, bh * 0.92) };
    if (side === 2) return { x: this.bx0 + this.encRng.range(bw * 0.08, bw * 0.92), y: this.by1 + margin };
    return { x: this.bx0 - margin, y: this.by0 + this.encRng.range(bh * 0.08, bh * 0.92) };
  }

  private acquireEnemy(kind: EnemyKind): EnemyRec | null {
    let e = this.freeEnemies.pop();
    if (!e) {
      const sprite = new Sprite(this.textures.grunt);
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.enemyLayer.addChild(sprite);
      e = {
        uid: 0, active: false, kind: 'grunt', bossId: null, elite: null, mini: false, required: false, targeted: false,
        x: 0, y: 0, vx: 0, vy: 0, r: 14, hp: 1, maxHp: 1, speed: 100, score: 100, shards: 1, color: COLORS.pink,
        contactDmg: 1, sprite, baseScale: 0.5, flash: 0, hitPunch: 0, rot: 0, rotSpeed: 0, phase: 0, t: 0,
        fireTimer: 0, fireInterval: 1.5, charge: 0, isBoss: false, entered: false, enraged: false, exposed: false,
        damageMul: 1, attackTimer: 0, attackIndex: 0, spiralTimer: 0, spiralAngle: 0, summonTimer: 0,
        guardRaider: false, lane: null, leechState: 0, leechTimer: 0, resHits: 0, speedMul: 1, hpMul: 1, slowT: 0,
        bornAt: 0, bState: 0, bTimer: 0, bPhase: 1, bTelegraph: 0, bAngle: 0, bCount: 0, bAux: 0, bFlag: false,
        bTag: '', bRole: 0, bSwitch: 0, bPattern: 0, bSafe: 0, bPartsDone: 0, bCycleBroken: false,
        aiX: 0, aiY: 0, aiA: 0, aiB: 0, aiT: 0,
      };
    }
    e.uid = this.nextUid++;
    e.active = true;
    return e;
  }

  private spawnEnemy(
    kind: EnemyKind,
    opts: {
      mini?: boolean;
      elite?: EliteTrait | null;
      x?: number;
      y?: number;
      tx?: number;
      ty?: number;
      spread?: number;
      required?: boolean;
      targeted?: boolean;
      lane?: Lane | null;
      guardRaider?: boolean;
      hpMul?: number;
      speedMul?: number;
      boss?: BossId;
      bossPhase?: 1 | 2 | 3;
      bossHpMul?: number;
      silentSpawn?: boolean;
    } = {},
  ): EnemyRec | null {
    const mandatory = kind === 'boss' || opts.boss !== undefined || opts.required === true || opts.targeted === true;
    if (this.enemies.length >= MAX_ENEMIES + (mandatory ? 8 : 0)) return null;
    if (!mandatory && this.enemies.length >= MAX_ENEMIES) return null;
    const e = this.acquireEnemy(kind);
    if (!e) return null;
    const def = ENEMY_DEFS[kind];
    const mini = opts.mini === true;
    const w = this.wave;
    this.waveUid++;
    e.kind = kind;
    e.bossId = null;
    e.elite = opts.elite ?? null;
    e.mini = mini;
    e.required = opts.required ?? false;
    e.targeted = opts.targeted ?? false;
    e.guardRaider = opts.guardRaider === true;
    e.lane = opts.lane ?? null;
    e.vx = 0;
    e.vy = 0;
    e.flash = 0;
    e.hitPunch = 0;
    e.rot = this.encRng.next() * TAU;
    e.phase = this.encRng.next() * TAU;
    e.t = 0;
    e.charge = 0;
    e.isBoss = false;
    e.entered = false;
    e.enraged = false;
    e.exposed = false;
    e.damageMul = 1;
    e.attackTimer = 1.6;
    e.attackIndex = 0;
    e.spiralTimer = 0;
    e.spiralAngle = 0;
    e.summonTimer = 6.5;
    e.leechState = 0;
    e.leechTimer = this.encRng.range(0.6, 1.4);
    e.resHits = 0;
    e.slowT = 0;
    e.bornAt = this.activeTime;
    e.bState = 0;
    e.bTimer = 0;
    e.bPhase = 1;
    e.bTelegraph = 0;
    e.bAngle = 0;
    e.bCount = 0;
    e.bAux = 0;
    e.bFlag = false;
    e.bTag = '';
    e.bRole = 0;
    e.bSwitch = 0;
    e.bPattern = 0;
    e.bSafe = 0;
    e.bPartsDone = 0;
    e.bCycleBroken = false;
    e.aiX = 0;
    e.aiY = 0;
    e.aiA = 0;
    e.aiB = 0;
    e.aiT = 0;

    // Position
    let pos: { x: number; y: number };
    if (opts.x !== undefined && opts.y !== undefined) {
      pos = { x: opts.x, y: opts.y };
    } else if (opts.tx !== undefined && opts.ty !== undefined) {
      const bw = this.classic ? this.w : this.boundsW;
      const bh = this.classic ? this.h : this.boundsH;
      const ox = this.classic ? 0 : this.bx0;
      const oy = this.classic ? 0 : this.by0;
      const spread = opts.spread ?? 0.06;
      const ang = this.encRng.next() * TAU;
      const rad = Math.sqrt(this.encRng.next()) * spread * bw * (mini ? 0.5 : 0.65);
      pos = {
        x: clamp(ox + opts.tx * bw + Math.cos(ang) * rad, ox + 30, ox + bw - 30),
        y: clamp(oy + opts.ty * bh + Math.sin(ang) * rad * (bh / bw), oy + 30, oy + bh - 30),
      };
    } else if (opts.lane && this.relayVisible && !this.classic) {
      pos = this.laneSpawnPos(opts.lane);
    } else {
      pos = this.edgeSpawn(mini ? 44 : 70);
    }
    e.x = pos.x;
    e.y = pos.y;

    if (kind === 'echo') {
      e.elite = null;
    }
    const hpMulBase = this.classic ? 1 + (w - 1) * 0.07 : (opts.hpMul ?? this.waveHpMul ?? 1);
    const spMulBase = this.classic ? 1 + Math.min(0.32, (w - 1) * 0.018) : (opts.speedMul ?? this.waveSpeedMul ?? 1);
    e.hpMul = hpMulBase;
    e.speedMul = spMulBase;
    if (kind === 'tank') {
      e.maxHp = Math.max(1, Math.round(def.hp * hpMulBase * (mini ? 0.5 : 1)));
      e.r = mini ? def.radius * 0.68 : def.radius;
      e.speed = def.speed * spMulBase * (mini ? 1.15 : 1);
      e.shards = mini ? 1 : def.shards;
      e.score = mini ? Math.round(def.score * 0.35) : def.score;
      e.baseScale = 0.5 * def.spriteScale * (mini ? 0.68 : 1);
    } else if (kind === 'dummy') {
      e.maxHp = def.hp;
      e.r = def.radius;
      e.speed = 0;
      e.shards = 0;
      e.score = 0;
      e.baseScale = 0.5 * def.spriteScale;
    } else if (kind === 'raider') {
      e.maxHp = Math.max(1, Math.round(def.hp * hpMulBase * (mini ? 0.5 : 1)));
      e.r = def.radius;
      const sp = opts.elite === 'speed' ? 1.25 : 1;
      e.speed = (opts.guardRaider ? 80 * sp : def.speed * spMulBase * sp) * (mini ? 1.15 : 1);
      e.shards = def.shards;
      e.score = def.score;
      e.baseScale = 0.5 * def.spriteScale;
    } else {
      e.maxHp = Math.max(1, Math.round(def.hp * hpMulBase * (mini ? 0.5 : 1)));
      e.r = mini ? def.radius * 0.68 : def.radius;
      const eliteSpeed = opts.elite === 'speed' ? 1.3 : 1;
      e.speed = def.speed * spMulBase * (mini ? 1.15 : 1) * eliteSpeed;
      e.shards = mini ? 1 : def.shards + (opts.elite ? 1 : 0);
      e.score = mini ? Math.round(def.score * 0.35) : def.score * (opts.elite ? 2 : 1);
      e.baseScale = 0.5 * def.spriteScale * (mini ? 0.68 : 1);
    }
    if (kind === 'echo') {
      e.maxHp = 1;
      e.shards = 0;
      e.score = 0;
      e.hp = 1;
    }
    e.hp = e.maxHp;
    e.color = def.color;
    e.contactDmg = 1;
    e.rotSpeed = kind === 'tank' ? 0.55 : kind === 'shooter' ? 1.25 : 0;
    e.fireTimer = this.encRng.range(0.9, 1.8);
    e.fireInterval = this.classic ? Math.max(0.95, 1.95 - w * 0.035) * rand(0.85, 1.2) : Math.max(1.0, 2.0 - w * 0.03) * this.encRng.range(0.9, 1.15);
    if (opts.elite === 'armor') e.fireInterval *= 0.95;
    e.attackTimer = 1.4;
    e.summonTimer = 6.5;
    if (kind === 'leech') e.t = 0;
    if (kind === 'dummy') e.hp = e.maxHp;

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

    if (kind !== 'boss' && kind !== 'dummy') {
      this.archiveSeen.add(kind);
    }
    if (kind !== 'dummy' && !opts.silentSpawn && (opts.x === undefined || opts.tx !== undefined)) {
      const cx = clamp(e.x, 14, this.classic ? this.w - 14 : this.bx1 - 14);
      const cy = clamp(e.y, 14, this.classic ? this.h - 14 : this.by1 - 14);
      this.fx.ring(cx, cy, 8, mini ? 30 : 50, e.color, 0.4, 0.7);
      this.fx.burst(cx, cy, {
        count: this.fxCount(5),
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
    if (kind === 'dummy') this.dummyUid = e.uid;
    return e;
  }

  private laneSpawnPos(lane: Lane): { x: number; y: number } {
    if (lane === 'N') return { x: this.relayX, y: this.by0 - 46 };
    if (lane === 'E') return { x: this.bx1 + 46, y: this.relayY };
    if (lane === 'S') return { x: this.relayX, y: this.by1 + 46 };
    return { x: this.bx0 - 46, y: this.relayY };
  }

  private spawnDummy(): void {
    if (this.dummyUid > 0) {
      const existing = this.enemies.find((e) => e.uid === this.dummyUid && e.active);
      if (existing) {
        existing.hp = existing.maxHp;
        return;
      }
    }
    const x = this.arenaCx();
    const y = this.by0 + this.boundsH * 0.38;
    const e = this.spawnEnemy('dummy', { x, y, silentSpawn: true, hpMul: 1, speedMul: 0 });
    if (e) {
      this.dummyDamageStart = null;
      this.dummySpawnAt = this.activeTime;
    }
  }

  private respawnDummy(): void {
    this.dummyUid = 0;
    this.spawnDummy();
  }

  private spawnBossClassic(): void {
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
    const e = this.spawnEnemy('boss', { x: best.x, y: best.y, silentSpawn: true });
    if (e) {
      this.setupWardenBoss(e, false, 1);
      this.audio.setBossPhrase('warden');
      this.audio.waveStart(true);
      const cx = clamp(best.x, 40, this.w - 40);
      const cy = clamp(best.y, 40, this.h - 40);
      this.fx.ring(cx, cy, 30, 260, COLORS.orange, 0.85, 0.9);
      this.fx.ring(cx, cy, 10, 160, 0xffffff, 0.55, 0.6, 0.1);
      this.shake = Math.max(this.shake, 10);
    }
  }

  private setupWardenBoss(e: EnemyRec, newMode: boolean, hpMul: number): void {
    const w = this.wave;
    e.kind = 'boss';
    e.bossId = 'warden';
    e.isBoss = true;
    e.bossId = 'warden';
    e.maxHp = newMode ? BOSSES.warden.hp * hpMul : 55 + w * 11;
    e.hp = e.maxHp;
    e.r = 54;
    e.speed = ENEMY_DEFS.boss.speed * (newMode ? Math.min(1.25, 1 + Math.max(0, w - 1) * 0.015) : 1);
    e.shards = newMode ? BOSSES.warden.shards : 22;
    e.score = ENEMY_DEFS.boss.score;
    e.color = ENEMY_DEFS.boss.color;
    e.baseScale = 0.5 * ENEMY_DEFS.boss.spriteScale;
    e.sprite.texture = this.textures.boss;
    e.sprite.tint = e.color;
    e.sprite.scale.set(e.baseScale);
    e.attackTimer = 1.6;
    e.attackIndex = 0;
    e.summonTimer = 6.5;
    e.spiralTimer = 0;
    e.spiralAngle = 0;
    e.enraged = false;
    e.entered = false;
    e.t = 0;
    this.archiveSeen.add('warden');
  }

  private spawnBossById(bossId: BossId, hpMul = 1, startPhase: 1 | 2 | 3 = 1): void {
    this.bossSpawnedForStage = true;
    const def = BOSSES[bossId];
    this.archiveSeen.add(bossId);
    this.audio.setBossPhrase(bossId);
    this.audio.bossPhase();
    if (bossId === 'binary') {
      const cx = this.arenaCx();
      const cy = this.by0 + this.boundsH * 0.26;
      const off = Math.min(250, this.boundsW * 0.22);
      for (let i = 0; i < 2; i++) {
        const e = this.spawnEnemy('boss', { x: cx + (i === 0 ? -off : off), y: cy, silentSpawn: true });
        if (!e) continue;
        e.kind = 'boss';
        e.bossId = 'binary';
        e.isBoss = true;
        e.aiA = i; // twin index
        e.bRole = i === 0 ? 0 : 1;
        e.bSwitch = 3.6;
        e.maxHp = def.hp * hpMul;
        e.hp = e.maxHp * (startPhase >= 3 ? 0.28 : startPhase === 2 ? 0.58 : 1);
        e.r = 40;
        e.speed = def.speed;
        e.shards = 13;
        e.score = 3750;
        e.color = def.color;
        e.baseScale = 0.78;
        e.sprite.texture = this.textures.binary;
        e.sprite.tint = e.color;
        e.sprite.scale.set(e.baseScale);
        e.entered = true;
        e.t = 0;
        e.fireTimer = 0.9 + i * 0.4;
        e.damageMul = 1;
        e.exposed = false;
        e.bState = 0;
      }
      this.tetherState = 0;
      this.tetherCd = 3.0;
      this.tetherTimer = 0;
      return;
    }
    // Choose a far point inside the arena (or entering from the far edge for Warden).
    const bw = this.boundsW;
    const bh = this.boundsH;
    const candidates = [
      { x: this.bx0 + bw / 2, y: this.by0 + bh * 0.2 },
      { x: this.bx0 + bw / 2, y: this.by0 + bh * 0.8 },
      { x: this.bx0 + bw * 0.22, y: this.by0 + bh / 2 },
      { x: this.bx0 + bw * 0.78, y: this.by0 + bh / 2 },
    ];
    let best = candidates[0];
    let bestD = -1;
    for (const c of candidates) {
      const d = (c.x - this.px) ** 2 + (c.y - this.py) ** 2;
      if (d > bestD) {
        bestD = d;
        best = c;
      }
    }
    if (bossId === 'warden') {
      const e = this.spawnEnemy('boss', { x: best.x, y: best.y, silentSpawn: true });
      if (!e) return;
      this.setupWardenBoss(e, true, hpMul);
      if (startPhase >= 2) {
        e.enraged = true;
        e.hp = e.maxHp * (startPhase >= 3 ? 0.3 : 0.5);
      }
      e.entered = false;
      this.fx.ring(best.x, best.y, 30, 260, COLORS.orange, 0.85, 0.9);
      this.shake = Math.max(this.shake, 10);
      return;
    }
    const e = this.spawnEnemy('boss', { x: best.x, y: best.y, silentSpawn: true });
    if (!e) return;
    e.kind = 'boss';
    e.bossId = bossId;
    e.isBoss = true;
    e.color = def.color;
    e.speed = def.speed;
    e.entered = true;
    // Keep the selected point away from the player, then clamp inside bounds.
    let sx = best.x;
    let sy = best.y;
    if (bossId === 'prism') {
      e.r = 46;
      e.baseScale = 0.8;
      e.sprite.texture = this.textures.prism;
      if (startPhase >= 3) {
        e.bState = 3;
        e.bTimer = 4.5;
        e.exposed = true;
        e.damageMul = 1.4;
      } else {
        e.bTimer = 0.8;
        e.bState = 0;
      }
    } else if (bossId === 'crucible') {
      e.r = 56;
      e.baseScale = 0.9;
      e.sprite.texture = this.textures.crucible;
      if (startPhase >= 3) {
        e.bState = 3;
        e.bTimer = 1.25;
        e.damageMul = 0.3;
      } else if (startPhase === 2) {
        e.bState = 2;
        e.bTimer = 4.5;
        e.exposed = true;
        e.damageMul = 1;
        this.spawnCrucibleVents(e);
      } else {
        e.bTimer = 0.7;
        e.bState = 0;
        e.damageMul = 0.3;
      }
    } else if (bossId === 'choir') {
      e.r = 62;
      e.baseScale = 0.95;
      e.sprite.texture = this.textures.choir;
      e.bTimer = 0.8;
      e.bState = 0;
      e.bPhase = 1;
    }
    e.maxHp = def.hp * hpMul;
    if (bossId === 'choir' && startPhase >= 2) {
      e.bPhase = startPhase === 3 ? 3 : 2;
      e.hp = e.maxHp * (startPhase === 3 ? 0.28 : 0.58);
      this.spawnChoirEmitters(e);
    } else {
      e.hp = e.maxHp;
    }
    e.score = def.score;
    e.shards = def.shards;
    e.baseScale = bossId === 'crucible' ? 0.9 : bossId === 'choir' ? 0.95 : 0.8;
    e.sprite.tint = e.color;
    e.sprite.scale.set(e.baseScale);
    e.rot = 0;
    sx = clamp(sx, this.bx0 + e.r + 40, this.bx1 - e.r - 40);
    sy = clamp(sy, this.by0 + e.r + 40, this.by1 - e.r - 40);
    e.x = sx;
    e.y = sy;
    e.sprite.x = sx;
    e.sprite.y = sy;
    this.fx.ring(sx, sy, 30, 260, def.color, 0.85, 0.9);
    this.fx.ring(sx, sy, 10, 160, 0xffffff, 0.55, 0.6, 0.1);
    this.shake = Math.max(this.shake, 10);
  }

  // =========================================================================
  // ENEMY UPDATE / AI
  // =========================================================================

  private updateEnemies(dt: number): void {
    const px = this.px;
    const py = this.py;
    const w = this.w;
    const h = this.h;
    const hasDecoy = this.decoy.active;
    const targetX = hasDecoy ? this.decoy.x : px;
    const targetY = hasDecoy ? this.decoy.y : py;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      e.t += dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.hitPunch > 0) e.hitPunch = Math.max(0, e.hitPunch - dt * 7);
      if (e.slowT > 0) e.slowT -= dt;

      if (e.kind === 'dummy') {
        // Stationary; nothing to update.
        continue;
      }

      const tgtX = hasDecoy && !e.isBoss ? targetX : px;
      const tgtY = hasDecoy && !e.isBoss ? targetY : py;
      const dx = tgtX - e.x;
      const dy = tgtY - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const slowFactor = e.slowT > 0 ? 0.5 : 1;

      switch (e.kind) {
        case 'grunt': {
          const wob = Math.sin(e.t * 4.2 + e.phase) * 0.32;
          const tx = (nx - ny * wob) * e.speed * slowFactor;
          const ty = (ny + nx * wob) * e.speed * slowFactor;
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
          e.vx += (ax * e.speed * slowFactor - e.vx) * k;
          e.vy += (ay * e.speed * slowFactor - e.vy) * k;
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
          e.vx += (ax * e.speed * slowFactor - e.vx) * k;
          e.vy += (ay * e.speed * slowFactor - e.vy) * k;
          e.rot += dt * (e.rotSpeed + (e.elite === 'speed' ? 1.5 : 0));
          if (e.charge > 0) {
            e.charge -= dt;
            if (e.charge <= 0) {
              e.fireTimer = e.fireInterval;
              if (!this.classic && this.veilTimer > 0) {
                // Untargetable: skip shot.
              } else {
                this.fireAimedAt(e.x, e.y, px, py, 300, 0xd39bff, 0.15, e.elite === 'speed' ? 6.5 : 6.5, 5.5);
                this.fx.ring(e.x, e.y, 6, 34, 0xd39bff, 0.22, 0.8);
                this.audio.enemyShoot();
              }
            }
          } else if (!this.classic && this.veilTimer > 0) {
            e.fireTimer = Math.max(e.fireTimer, 0.4);
          } else {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0) e.charge = 0.32;
          }
          break;
        }
        case 'tank': {
          const k = Math.min(1, dt * 2.2);
          e.vx += (nx * e.speed * slowFactor - e.vx) * k;
          e.vy += (ny * e.speed * slowFactor - e.vy) * k;
          e.rot += dt * e.rotSpeed;
          break;
        }
        case 'raider': {
          if (e.guardRaider && this.relayVisible) {
            const rdx = this.relayX - e.x;
            const rdy = this.relayY - e.y;
            const rd = Math.hypot(rdx, rdy) || 1;
            e.vx = (rdx / rd) * e.speed;
            e.vy = (rdy / rd) * e.speed;
            e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
            if (rd < e.r + 30) {
              // Reaches relay: costs 1 integrity and disappears.
              this.hitRelay();
              this.fx.ring(e.x, e.y, 10, 80, COLORS.pink, 0.35, 0.9);
              this.fx.explosion(e.x, e.y, e.color, 0.8);
              this.releaseAndRemoveEnemyAt(i);
              this.archiveSeen.add('raider');
              if (this.phase !== 'active') return;
              continue;
            }
          } else {
            const wob = Math.sin(e.t * 4.0 + e.phase) * 0.2;
            const k = Math.min(1, dt * 4.2);
            e.vx += ((nx - ny * wob) * e.speed * slowFactor - e.vx) * k;
            e.vy += ((ny + nx * wob) * e.speed * slowFactor - e.vy) * k;
            e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
          }
          break;
        }
        case 'mirror': {
          const k = Math.min(1, dt * 2.6);
          const desired = 230;
          const radial = dist > desired + 40 ? 1 : dist < desired - 60 ? -1 : 0;
          e.vx += (nx * radial * e.speed * slowFactor - e.vx) * k;
          e.vy += (ny * radial * e.speed * slowFactor - e.vy) * k;
          e.rot = Math.atan2(ny, nx) + Math.PI / 2;
          e.aiA = Math.atan2(ny, nx); // shield direction (toward target)
          break;
        }
        case 'leech': {
          if (e.leechState === 0) {
            e.leechTimer -= dt;
            const k = Math.min(1, dt * 3.2);
            const radial = dist > 220 ? 1 : dist < 160 ? -0.6 : 0;
            e.vx += (nx * radial * e.speed * slowFactor - e.vx) * k;
            e.vy += (ny * radial * e.speed * slowFactor - e.vy) * k;
            e.rot = Math.atan2(ny, nx) + Math.PI / 2;
            if (e.leechTimer <= 0 && dist < 310 && this.playerAlive && (this.classic || this.veilTimer <= 0)) {
              e.leechState = 2;
              e.leechTimer = 0;
              this.fx.ring(e.x, e.y, 8, 46, e.color, 0.25, 0.8);
              this.toast('TETHERED — BREAK LINE OR SHOOT THE LEECH', 'violet', 1200);
            }
          } else if (e.leechState === 2) {
            // Tethered: hold position and pull gently.
            e.vx *= Math.exp(-6 * dt);
            e.vy *= Math.exp(-6 * dt);
            e.rot = Math.atan2(py - e.y, px - e.x) + Math.PI / 2;
            if (!this.playerAlive || this.veilTimer > 0 || dist > 420) {
              e.leechState = 3;
              e.leechTimer = 2.0;
            }
          } else {
            // Recovering: brief window before re-tethering.
            e.leechTimer -= dt;
            e.vx *= Math.exp(-3 * dt);
            e.vy *= Math.exp(-3 * dt);
            e.rot = Math.atan2(ny, nx) + Math.PI / 2;
            if (e.leechTimer <= 0) {
              e.leechState = 0;
              e.leechTimer = 0.8;
            }
          }
          break;
        }
        case 'echo': {
          // Hollow decoy mimics a slow formation approach.
          const wob = Math.sin(e.t * 3.4 + e.phase) * 0.35;
          const k = Math.min(1, dt * 3);
          e.vx += ((nx - ny * wob) * e.speed - e.vx) * k;
          e.vy += ((ny + nx * wob) * e.speed - e.vy) * k;
          e.rot = Math.atan2(e.vy, e.vx) + Math.PI / 2;
          break;
        }
        case 'boss': {
          if (e.bossId === 'warden') this.updateWarden(e, dt, nx, ny);
          else if (e.bossId === 'prism') this.updatePrism(e, dt);
          else if (e.bossId === 'crucible') this.updateCrucible(e, dt);
          else if (e.bossId === 'binary') this.updateBinary(e, dt, nx, ny);
          else if (e.bossId === 'choir') this.updateChoir(e, dt);
          break;
        }
      }

      if (!e.active) continue;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (this.classic) {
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
      } else {
        if (e.kind === 'shooter' || e.kind === 'boss' || e.kind === 'mirror' || e.kind === 'leech' || e.kind === 'raider') {
          if (!e.entered) {
            if (e.x > this.bx0 + e.r && e.x < this.bx1 - e.r && e.y > this.by0 + e.r && e.y < this.by1 - e.r) e.entered = true;
          } else {
            e.x = clamp(e.x, this.bx0 + e.r + 6, this.bx1 - e.r - 6);
            e.y = clamp(e.y, this.by0 + e.r + 6, this.by1 - e.r - 6);
          }
        } else {
          e.x = clamp(e.x, this.bx0 - 120, this.bx1 + 120);
          e.y = clamp(e.y, this.by0 - 120, this.by1 + 120);
        }
      }

      // Boss beam/slam hazards that need current positions update below.

      const sp = e.sprite;
      sp.x = e.x;
      sp.y = e.y;
      sp.rotation = e.rot;
      sp.scale.set(e.baseScale * (1 + e.hitPunch * 0.2));
      if (e.kind === 'echo') {
        sp.alpha = 0.72 + Math.sin(e.t * 5 + e.phase) * 0.12;
        sp.tint = e.color;
      } else {
        sp.alpha = 1;
        if (e.charge > 0) sp.tint = 0xfff3d6;
        else if (e.flash > 0) sp.tint = 0xffffff;
        else if (e.elite === 'armor' && e.kind !== 'boss') sp.tint = 0xffe8a8;
        else if (e.elite === 'speed' && e.kind !== 'boss') sp.tint = 0xffffff;
        else if (e.isBoss && e.enraged) sp.tint = 0xffa26b;
        else sp.tint = e.color;
      }
      if (e.kind === 'boss' && e.exposed) sp.tint = 0xffffff;
    }

    // Binary shared tether.
    if (!this.classic) this.updateBinaryTether(dt);

  }

  private releaseAndRemoveEnemyAt(index: number): void {
    const e = this.enemies[index];
    const last = this.enemies.pop()!;
    if (index < this.enemies.length) this.enemies[index] = last;
    this.releaseEnemy(e);
  }

  private hitRelay(): void {
    if (!this.relayVisible || this.relayHp <= 0) return;
    this.relayHp = Math.max(0, this.relayHp - 1);
    this.relayMin = Math.min(this.relayMin, this.relayHp);
    this.shake = Math.max(this.shake, 9);
    this.audio.hurt();
    this.flash('hurt');
    this.fx.ring(this.relayX, this.relayY, 20, 110, COLORS.pink, 0.4, 0.9);
    this.toast(`RELAY HIT — ${this.relayHp}/${this.relayMax} INTEGRITY`, 'pink', 1500);
    if (this.relayHp <= 0) {
      this.finishCause = 'The relay was destroyed.';
      this.finishRun(false, 'relay', 'The relay was destroyed.');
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
        if (a.isBoss && b.isBoss) {
          continue;
        } else if (a.isBoss) {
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

  // =========================================================================
  // BOSS AIs
  // =========================================================================

  private updateWarden(e: EnemyRec, dt: number, nx: number, ny: number): void {
    const ratio = e.hp / e.maxHp;
    if (!e.enraged && ratio <= 0.5) {
      e.enraged = true;
      e.attackTimer = Math.min(e.attackTimer, 1.2);
      e.summonTimer = Math.min(e.summonTimer, 1.5);
      this.fx.ring(e.x, e.y, 30, 360, COLORS.orange, 0.6, 1);
      this.fx.ring(e.x, e.y, 10, 240, 0xff3d3d, 0.5, 0.7, 0.08);
      this.shake = Math.max(this.shake, 12);
      this.audio.hurt();
      this.bossPhaseEvent(e, 'WARDEN ENRAGED');
    }
    const speed = e.speed * (e.enraged ? 1.45 : 1) * (e.entered ? 1 : 3.6);
    const k = Math.min(1, dt * 1.9);
    e.vx += (nx * speed - e.vx) * k;
    e.vy += (ny * speed - e.vy) * k;
    e.rot += dt * (e.enraged ? 1.05 : 0.5);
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
        const add = this.spawnEnemy(kind, {
          x: clamp(ox, this.classic ? 30 : this.bx0 + 30, this.classic ? this.w - 30 : this.bx1 - 30),
          y: clamp(oy, this.classic ? 30 : this.by0 + 30, this.classic ? this.h - 30 : this.by1 - 30),
          silentSpawn: true,
          hpMul: 1,
        });
        if (add) {
          add.vx = Math.cos(ang) * 120;
          add.vy = Math.sin(ang) * 120;
        }
      }
      this.fx.ring(e.x, e.y, 40, 200, COLORS.orange, 0.45, 0.5);
    }
  }

  private bossPhaseEvent(e: EnemyRec, text: string): void {
    if (!this.classic) {
      const name = e.bossId ? BOSSES[e.bossId].name : 'BOSS';
      this.toast(text, 'pink', 1600);
      this.emitBossEnergy(e.x, e.y, 5);
    } else {
      this.toast(text, 'pink', 1500);
    }
  }

  private emitBossEnergy(x: number, y: number, count: number): void {
    if (this.classic || this.snapshot.coreDrops === false) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const sp = rand(80, 240);
      this.dropPickup('shard', clamp(x + rand(-14, 14), this.bx0 + 20, this.bx1 - 20), clamp(y + rand(-14, 14), this.by0 + 20, this.by1 - 20), Math.cos(a) * sp, Math.sin(a) * sp);
    }
  }

  private bossCenterHover(e: EnemyRec, dt: number, speedFactor: number, cxOff: number, cyOff: number): void {
    const tx = this.arenaCx() + Math.sin(e.t * 0.45 + (e.aiT || 0)) * cxOff;
    const ty = this.by0 + this.boundsH * 0.26 + Math.cos(e.t * 0.6 + (e.aiT || 0)) * cyOff;
    const dx = tx - e.x;
    const dy = ty - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const sp = e.speed * speedFactor;
    const k = Math.min(1, dt * 2.2);
    e.vx += ((dx / d) * Math.min(sp, d * 2) - e.vx) * k;
    e.vy += ((dy / d) * Math.min(sp, d * 2) - e.vy) * k;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
  }

  private asyncNoop(): void {}

  private ownerBoss(owner: BossId): EnemyRec | null {
    for (const e of this.enemies) {
      if (e.active && e.isBoss && e.bossId === owner) return e;
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // PRISM
  // -------------------------------------------------------------------------

  private prismMirrors(): PartRec[] {
    const out: PartRec[] = [];
    for (const p of this.parts) {
      if (p.active && p.type === 'mirror' && p.owner === 'prism') out.push(p);
    }
    return out;
  }

  private spawnPrismMirrors(e: EnemyRec): void {
    const hp = 8 * Math.max(1, e.hpMul ?? 1);
    const a = Math.atan2(this.py - e.y, this.px - e.x);
    const r = 190;
    const slotAngles = [a + 0.62, a - 0.62];
    for (const ang of slotAngles) {
      const p = this.acquirePart('mirror', 'prism', e.x + Math.cos(ang) * r, e.y + Math.sin(ang) * r, 20, hp);
      p.angle = ang;
    }
    e.aiX = this.px;
    e.aiY = this.py;
    e.bPartsDone = 0;
    e.bCycleBroken = false;
  }

  private prismBeamEnds(p: PartRec, e: EnemyRec): { x1: number; y1: number; x2: number; y2: number } {
    const dx = e.aiX - p.x;
    const dy = e.aiY - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    return { x1: p.x, y1: p.y, x2: p.x + ux * 980, y2: p.y + uy * 980 };
  }

  private updatePrism(e: EnemyRec, dt: number): void {
    if (e.bState === 0) {
      this.bossCenterHover(e, dt, 1, 220, 90);
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        e.bState = 1;
        e.bTimer = 1.5;
        e.exposed = false;
        e.damageMul = 1;
        this.spawnPrismMirrors(e);
        this.toast('PRISM — READ THE BEAM PATHS', 'amber', 1300);
        this.audio.warning();
      }
      return;
    }
    if (e.bState === 1) {
      // Telegraph: hold still, aim beams at the player's cast position.
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.bTimer -= dt;
      // occasional aimed fan
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 1.6;
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let i = -1; i <= 1; i++) this.fireEnemyBulletAngle(e.x, e.y, base + i * 0.24, 255, 0x8fe6ff, 5.5, 4.5);
        this.audio.enemyShoot();
      }
      if (e.bTimer <= 0) {
        e.bState = 2;
        e.bTimer = 0.42;
        this.audio.enemyShoot();
        this.fx.ring(e.x, e.y, 20, 150, 0x8fe6ff, 0.3, 0.8);
      }
      return;
    }
    if (e.bState === 2) {
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.bTimer -= dt;
      // Beams damage the player.
      for (const p of this.prismMirrors()) {
        const seg = this.prismBeamEnds(p, e);
        const { d, cx, cy } = pointSegDist(this.px, this.py, seg.x1, seg.y1, seg.x2, seg.y2);
        if (d <= 14 + HIT_R) {
          this.hurtPlayer(cx, cy, 1, 'Hull destroyed by Prism beam.');
          break;
        }
      }
      if (e.bTimer <= 0) {
        // Short opening after the sweep.
        for (let i = this.parts.length - 1; i >= 0; i--) {
          const p = this.parts[i];
          if (p.active && p.owner === 'prism') {
            this.fx.burst(p.x, p.y, { count: 10, speedMin: 40, speedMax: 220, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 4, sizeMax: 9, colors: [0xffffff, 0x8fe6ff], drag: 2.5 });
            this.releasePartAt(i);
          }
        }
        e.bState = 3;
        e.bTimer = 2.0;
        e.exposed = true;
        e.damageMul = 1.4;
        this.emitBossEnergy(e.x, e.y, 3);
        this.audio.clink();
      }
      return;
    }
    if (e.bState === 3) {
      // Opening.
      e.vx *= Math.exp(-6 * dt);
      e.vy *= Math.exp(-6 * dt);
      e.bTimer -= dt;
      e.exposed = true;
      e.damageMul = 1.4;
      if (e.bTimer <= 0) {
        e.exposed = false;
        e.damageMul = 1;
        e.bState = 1;
        e.bTimer = 1.5;
        this.spawnPrismMirrors(e);
        this.audio.warning();
      }
      return;
    }
  }

  private onPrismMirrorBroken(p: PartRec): void {
    const e = this.ownerBoss('prism');
    if (!e) return;
    e.bPartsDone++;
    const remaining = this.prismMirrors().filter((q) => q.active && q !== p).length;
    if (e.bState === 1 || e.bState === 2) {
      if (e.bPartsDone >= 2 || remaining === 0) {
        // Both mirrors broken in one exposure cycle -> long opening.
        this.mirrorsBrokenOneCycle = true;
        e.bCycleBroken = true;
        for (let i = this.parts.length - 1; i >= 0; i--) {
          const q = this.parts[i];
          if (q.active && q.owner === 'prism') this.releasePartAt(i);
        }
        e.bState = 3;
        e.bTimer = 5.5;
        e.exposed = true;
        e.damageMul = 1.5;
        this.toast('MIRRORS BROKEN — LONG OPENING', 'mint', 1700);
        this.emitBossEnergy(e.x, e.y, 5);
        this.audio.bossPhase();
      }
    }
  }

  // -------------------------------------------------------------------------
  // CRUCIBLE
  // -------------------------------------------------------------------------

  private crucibleVents(): PartRec[] {
    const out: PartRec[] = [];
    for (const p of this.parts) if (p.active && p.type === 'vent' && p.owner === 'crucible') out.push(p);
    return out;
  }

  private spawnCrucibleVents(e: EnemyRec): void {
    const hp = 9 * Math.max(0.8, (e.hpMul ?? 1) * 0.8);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * (TAU / 3) + e.t * 0.3;
      const p = this.acquirePart('vent', 'crucible', e.x + Math.cos(a) * 132, e.y + Math.sin(a) * 132, 22, hp);
      p.angle = a;
    }
  }

  private updateCrucible(e: EnemyRec, dt: number): void {
    if (e.bState === 0) {
      this.bossCenterHover(e, dt, 1, 160, 60);
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        e.bState = 1;
        e.bTimer = 1.05;
        e.aiX = this.px;
        e.aiY = this.py;
        e.aiA = 1; // active warning
        this.audio.warning();
      }
      return;
    }
    if (e.bState === 1) {
      // Slam telegraph.
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        const tx = e.aiX;
        const ty = e.aiY;
        const d = Math.hypot(this.px - tx, this.py - ty);
        this.fx.ring(tx, ty, 20, 170, 0xffb14d, 0.5, 0.95, 0, 2.5);
        this.fx.explosion(tx, ty, 0xffb14d, 1.4);
        this.shake = Math.max(this.shake, 16);
        this.audio.explode(1.1);
        if (d <= 155 + HIT_R) this.hurtPlayer(tx, ty, 1, 'Hull destroyed by Crucible slam.');
        if (this.phase !== 'active') return;
        // Radiating shock ring.
        const n = 14;
        const off = Math.random() * TAU;
        for (let i = 0; i < n; i++) this.fireEnemyBulletAngle(tx, ty, off + (i / n) * TAU, 185, 0xffb14d, 6, 4.5);
        e.bState = 2;
        e.bTimer = 4.5;
        e.exposed = true;
        e.damageMul = 1;
        e.bCycleBroken = false;
        e.bPartsDone = 0;
        this.spawnCrucibleVents(e);
        this.emitBossEnergy(e.x, e.y, 3);
        this.toast('ARMOR OPEN — BREAK THE VENTS', 'mint', 1400);
      }
      return;
    }
    if (e.bState === 2) {
      // Exposed opening; vents orbit.
      e.vx *= Math.exp(-6 * dt);
      e.vy *= Math.exp(-6 * dt);
      e.bTimer -= dt;
      e.exposed = true;
      e.damageMul = 1;
      for (const p of this.crucibleVents()) {
        const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
        const k = Math.min(1, dt * 6);
        p.x += ((e.x + ((p.x - e.x) / d) * 132) - p.x) * k;
        p.y += ((e.y + ((p.y - e.y) / d) * 132) - p.y) * k;
      }
      if (e.bTimer <= 0) {
        // Clear remaining vents.
        for (let i = this.parts.length - 1; i >= 0; i--) {
          const p = this.parts[i];
          if (p.active && p.owner === 'crucible') {
            this.fx.burst(p.x, p.y, { count: 8, speedMin: 40, speedMax: 200, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 4, sizeMax: 9, colors: [0xffffff, 0xffb14d], drag: 2.5 });
            this.releasePartAt(i);
          }
        }
        e.exposed = false;
        e.damageMul = 0.3;
        if (e.bCycleBroken) {
          e.bState = 1;
          e.bTimer = 1.0;
          e.aiX = this.px;
          e.aiY = this.py;
          this.audio.warning();
        } else {
          e.bState = 3;
          e.bTimer = 1.25;
          this.audio.warning();
        }
      }
      return;
    }
    if (e.bState === 3) {
      // Pulse telegraph.
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        e.bState = 4;
        e.bTimer = 0.35;
        const count = e.enraged ? 20 : 16;
        const off = Math.random() * TAU;
        for (let i = 0; i < count; i++) {
          this.fireEnemyBulletAngle(e.x, e.y, off + (i / count) * TAU, 200, 0xff5a2e, 6.5, 5.5);
        }
        this.fx.ring(e.x, e.y, 30, 230, 0xff5a2e, 0.4, 0.85);
        this.audio.enemyShoot();
      }
      return;
    }
    if (e.bState === 4) {
      e.vx *= Math.exp(-7 * dt);
      e.vy *= Math.exp(-7 * dt);
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        e.bState = 1;
        e.bTimer = 1.05;
        e.aiX = this.px;
        e.aiY = this.py;
        this.audio.warning();
      }
      return;
    }
  }

  private onCrucibleVentBroken(p: PartRec): void {
    this.ventsDestroyed++;
    const e = this.ownerBoss('crucible');
    if (!e) return;
    e.bPartsDone++;
    if (e.bState === 2) {
      const remain = this.crucibleVents().filter((q) => q.active && q !== p).length;
      if (remain === 0) {
        e.bCycleBroken = true;
        e.bTimer += 2.0;
        this.toast('PULSE CANCELLED — OPENING EXTENDED', 'mint', 1600);
        this.emitBossEnergy(e.x, e.y, 3);
        this.audio.bossPhase();
      }
    }
  }

  // -------------------------------------------------------------------------
  // BINARY
  // -------------------------------------------------------------------------

  private binaryTwins(): EnemyRec[] {
    const out: EnemyRec[] = [];
    for (const e of this.enemies) if (e.active && e.isBoss && e.bossId === 'binary') out.push(e);
    return out;
  }

  private updateBinary(e: EnemyRec, dt: number, nx: number, ny: number): void {
    e.bSwitch -= dt;
    if (e.bSwitch <= 0) {
      e.bSwitch = 3.8;
      e.bRole = e.bRole === 0 ? 1 : 0;
    }
    const survivor = e.aiB === 1;
    const speedMul = survivor ? 1.35 : 1;
    if (e.bRole === 0) {
      // Chaser
      const sp = e.speed * 1.1 * speedMul;
      const k = Math.min(1, dt * 2.8);
      e.vx += (nx * sp - e.vx) * k;
      e.vy += (ny * sp - e.vy) * k;
      e.rot += dt * 1.4;
    } else {
      // Ranged: keep distance, fire aimed fans.
      const dist = Math.hypot(nx, ny) || 1;
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;
      let radial = 0;
      if (d > 380) radial = 1;
      else if (d < 280) radial = -1;
      const strafe = e.aiA === 0 ? 1 : -1;
      const ax = ux * radial - uy * strafe * 0.7;
      const ay = uy * radial + ux * strafe * 0.7;
      const sp = e.speed * 0.85 * speedMul;
      const k = Math.min(1, dt * 3);
      e.vx += (ax * sp - e.vx) * k;
      e.vy += (ay * sp - e.vy) * k;
      e.rot += dt * 1.1;
      void dist;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = (survivor ? 0.85 : 1.15);
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        const fan = survivor ? 5 : 3;
        for (let i = 0; i < fan; i++) {
          const a = base + (i - (fan - 1) / 2) * 0.2;
          this.fireEnemyBulletAngle(e.x, e.y, a, 280, 0xb48cff, 6, 5);
        }
        this.fx.ring(e.x, e.y, 8, 46, 0xb48cff, 0.22, 0.7);
        this.audio.enemyShoot();
      }
    }
  }

  private updateBinaryTether(dt: number): void {
    const twins = this.binaryTwins();
    if (twins.length < 2) {
      this.tetherState = 0;
      return;
    }
    const a = twins[0];
    const b = twins[1];
    if (this.tetherState === 0) {
      this.tetherCd -= dt;
      if (this.tetherCd <= 0) {
        this.tetherState = 1;
        this.tetherTimer = 1.0;
        this.audio.warning();
      }
    } else if (this.tetherState === 1) {
      this.tetherTimer -= dt;
      if (this.tetherTimer <= 0) {
        this.tetherState = 2;
        this.tetherTimer = 0.9;
        this.audio.enemyShoot();
        this.fx.ring((a.x + b.x) / 2, (a.y + b.y) / 2, 20, 180, 0xb48cff, 0.35, 0.8);
        this.emitBossEnergy(a.x, a.y, 4);
        this.emitBossEnergy(b.x, b.y, 4);
      }
    } else if (this.tetherState === 2) {
      this.tetherTimer -= dt;
      const { d, cx, cy } = pointSegDist(this.px, this.py, a.x, a.y, b.x, b.y);
      if (d <= 13 + HIT_R) {
        this.hurtPlayer(cx, cy, 1, 'Hull destroyed by the Binary tether.');
      }
      if (this.tetherTimer <= 0) {
        this.tetherState = 0;
        this.tetherCd = 2.7;
      }
    }
  }

  // -------------------------------------------------------------------------
  // THE CHOIR
  // -------------------------------------------------------------------------

  private choirEmitters(): PartRec[] {
    const out: PartRec[] = [];
    for (const p of this.parts) if (p.active && p.type === 'emitter' && p.owner === 'choir') out.push(p);
    return out;
  }

  private spawnChoirEmitters(e: EnemyRec): void {
    const hp = 14 * Math.max(0.8, (e.hpMul ?? 1) * 0.8);
    for (const a of [0, Math.PI]) {
      const p = this.acquirePart('emitter', 'choir', e.x + Math.cos(a) * 170, e.y + Math.sin(a) * 170, 20, hp);
      p.angle = a;
      p.t = 0.6;
    }
  }

  private enterChoirPhase(e: EnemyRec, phase: number): void {
    e.bPhase = phase;
    e.bState = 90;
    e.bTimer = 1.25;
    e.exposed = false;
    e.damageMul = 0;
    e.bPattern = 0;
    this.audio.bossPhase();
    this.emitBossEnergy(e.x, e.y, 5);
    this.fx.ring(e.x, e.y, 24, 300, 0xffe8a8, 0.6, 0.9);
    this.toast(`THE CHOIR · PHASE ${phase}`, 'amber', 1500);
    if (phase === 2) {
      this.spawnChoirEmitters(e);
      e.bTimer = 1.25;
    } else if (phase === 3) {
      e.bTimer = 1.25;
      e.bAngle = 0;
    } else if (phase === 4) {
      // Final exposed damage race.
      e.exposed = true;
      e.damageMul = 1.25;
      e.bState = 1;
      e.bTimer = 0.9;
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        if (p.active && p.owner === 'choir') {
          this.fx.burst(p.x, p.y, { count: 8, speedMin: 40, speedMax: 200, lifeMin: 0.2, lifeMax: 0.4, sizeMin: 4, sizeMax: 9, colors: [0xffffff, 0xffe8a8], drag: 2.5 });
          this.releasePartAt(i);
        }
      }
      this.toast('THE CHOIR EXPOSED — FINISH IT', 'mint', 1800);
      this.audio.bossPhase();
    }
  }

  private updateChoir(e: EnemyRec, dt: number): void {
    this.bossCenterHover(e, dt, 0.8, 180, 70);
    if (e.bState === 0) {
      e.bTimer -= dt;
      if (e.bTimer <= 0) {
        e.bState = 1;
        e.bTimer = 1.2;
        e.bAngle = 0;
      }
      return;
    }
    if (e.bState === 90) {
      e.vx *= Math.exp(-8 * dt);
      e.vy *= Math.exp(-8 * dt);
      e.bTimer -= dt;
      if (e.bTimer <= 0 && e.bPhase !== 4) {
        e.bState = 1;
        e.bTimer = 1.0;
        e.damageMul = 1;
      }
      return;
    }
    // Phase transition checks by health ratio.
    const ratio = e.hp / e.maxHp;
    if (e.bPhase === 1 && ratio <= 0.66) {
      this.enterChoirPhase(e, 2);
      return;
    }
    if (e.bPhase === 2 && ratio <= 0.33) {
      this.enterChoirPhase(e, 3);
      return;
    }
    if (e.bPhase === 3 && ratio <= 0.15) {
      this.enterChoirPhase(e, 4);
      return;
    }

    // Emitter upkeep (phase 2/3).
    if (e.bPhase === 2 || e.bPhase === 3) {
      const em = this.choirEmitters();
      if (em.length < 2) {
        this.choirEmitterRespawn -= dt;
        if (this.choirEmitterRespawn <= 0) {
          for (const want of [0, Math.PI]) {
            const has = em.some((p) => Math.abs(((p.angle - want + Math.PI * 3) % TAU) - Math.PI) < 0.8);
            if (!has && this.choirEmitters().length < 2) {
              const hp = 14 * Math.max(0.8, (e.hpMul ?? 1) * 0.8);
              const p = this.acquirePart('emitter', 'choir', e.x + Math.cos(want) * 170, e.y + Math.sin(want) * 170, 20, hp);
              p.angle = want;
              p.t = 0.8;
            }
          }
          this.choirEmitterRespawn = 7.5;
        }
      }
      for (const p of em) {
        if (!p.active) continue;
        p.t -= dt;
        if (p.t <= 0) {
          p.t = e.bPhase === 2 ? 1.5 : 1.25;
          const a = Math.atan2(this.py - p.y, this.px - p.x);
          this.fireEnemyBulletAngle(p.x, p.y, a, 235, 0xffe8a8, 6, 5);
          this.audio.enemyShoot();
        }
      }
    }

    e.bTimer -= dt;
    if (e.bTimer > 0) return;

    if (e.bPhase === 1) {
      e.bTimer = 2.3;
      if (e.bPattern % 2 === 0) {
        const count = 12;
        const off = Math.random() * TAU;
        for (let i = 0; i < count; i++) this.fireEnemyBulletAngle(e.x, e.y, off + (i / count) * TAU, 160, 0xffe8a8, 6, 5.5);
        this.fx.ring(e.x, e.y, 22, 110, 0xffe8a8, 0.3, 0.6);
      } else {
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let i = -1; i <= 1; i++) this.fireEnemyBulletAngle(e.x, e.y, base + i * 0.22, 275, 0xff4fd8, 6, 5);
      }
      e.bPattern++;
      this.audio.enemyShoot();
    } else if (e.bPhase === 2) {
      e.bTimer = 1.95;
      if (e.bPattern % 2 === 0) {
        const count = 16;
        const off = Math.random() * TAU;
        for (let i = 0; i < count; i++) this.fireEnemyBulletAngle(e.x, e.y, off + (i / count) * TAU, 170, 0xffe8a8, 6, 5.5);
        this.fx.ring(e.x, e.y, 22, 120, 0xffe8a8, 0.3, 0.6);
      } else {
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let i = -2; i <= 2; i++) this.fireEnemyBulletAngle(e.x, e.y, base + i * 0.2, 285, 0xff4fd8, 6, 5);
      }
      e.bPattern++;
      this.audio.enemyShoot();
    } else if (e.bPhase === 3) {
      e.bTimer = 1.7;
      // Rotating ring with two clear exits.
      e.bAngle += 0.42;
      const count = 20;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        const d1 = Math.abs(((a - e.bAngle + Math.PI * 3) % TAU) - Math.PI);
        const d2 = Math.abs(((a - e.bAngle - Math.PI + Math.PI * 3) % TAU) - Math.PI);
        if (d1 < 0.5 || d2 < 0.5) continue;
        this.fireEnemyBulletAngle(e.x, e.y, a, 180, 0xffe8a8, 6, 5.5);
      }
      if (e.bPattern % 2 === 1) {
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let i = -1; i <= 1; i++) this.fireEnemyBulletAngle(e.x, e.y, base + i * 0.22, 270, 0xff4fd8, 6, 5);
      }
      e.bPattern++;
      this.audio.enemyShoot();
    } else {
      // Phase 4: exposed damage race with repeating safe gaps.
      e.bTimer = 1.15;
      e.bAngle += 0.12;
      const count = 18;
      const gaps = [e.bAngle, e.bAngle + Math.PI];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        if (Math.abs(((a - gaps[0] + Math.PI * 3) % TAU) - Math.PI) < 0.55) continue;
        if (Math.abs(((a - gaps[1] + Math.PI * 3) % TAU) - Math.PI) < 0.55) continue;
        this.fireEnemyBulletAngle(e.x, e.y, a, 165, 0xffe8a8, 6, 5.5);
      }
      this.audio.enemyShoot();
    }
  }


  // =========================================================================
  // PROJECTILES / PICKUPS / SPECIAL AREAS / HAZARDS
  // =========================================================================

  private burstEnemyBullet(b: EBullet): void {
    this.fx.burst(b.x, b.y, {
      count: this.fxCount(2),
      speedMin: 20,
      speedMax: 120,
      lifeMin: 0.15,
      lifeMax: 0.35,
      sizeMin: 4,
      sizeMax: 9,
      colors: [0xffffff, b.color],
      drag: 2.5,
    });
  }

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
    b.color = color;
    const sp = b.sprite;
    sp.texture = this.textures.orb;
    sp.tint = color;
    sp.scale.set(this.options.highContrast ? 0.64 : 0.52);
    sp.x = x;
    sp.y = y;
    sp.alpha = 1;
  }

  private fireAimedAt(
    x: number,
    y: number,
    tx: number,
    ty: number,
    speed: number,
    color: number,
    lead = 0,
    r = 6.5,
    life = 5.5,
  ): void {
    const px = tx + this.pvx * lead;
    const py = ty + this.pvy * lead;
    const a = Math.atan2(py - y, px - x) + (Math.random() - 0.5) * 0.04;
    this.fireEnemyBulletAngle(x, y, a, speed, color, r, life);
  }

  private updateBullets(dt: number): void {
    const minX = this.classic ? -30 : this.bx0 - 30;
    const maxX = this.classic ? this.w + 30 : this.bx1 + 30;
    const minY = this.classic ? -30 : this.by0 - 30;
    const maxY = this.classic ? this.h + 30 : this.by1 + 30;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) {
        this.releaseBulletAt(i);
        continue;
      }
      const sp = b.sprite;
      sp.x = b.x;
      sp.y = b.y;
      sp.rotation = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      const orb = b.tex === 'orb';
      sp.texture = orb ? this.textures.orb : this.textures.bullet;
      sp.tint = b.color;
      if (orb) {
        const pulse = 1 + Math.sin(b.life * 26) * 0.06;
        sp.scale.set(b.scaleX * pulse, b.scaleY * pulse);
        const ring = b.ringSprite;
        if (b.orbHeavy && ring) {
          ring.visible = true;
          ring.x = b.x;
          ring.y = b.y;
          ring.rotation = -b.life * 1.4;
          ring.scale.set(0.23 * (0.94 + 0.08 * Math.sin(b.life * 22)));
          ring.alpha = 0.82 + 0.14 * Math.sin(b.life * 16);
        } else if (ring) {
          ring.visible = false;
        }
      } else if (b.ringSprite) {
        b.ringSprite.visible = false;
      }
      sp.alpha = 1;
    }
  }

  private updateEnemyBullets(dt: number): void {
    if (this.barrierHitCd > 0) this.barrierHitCd -= dt;
    const minX = this.classic ? -40 : this.bx0 - 70;
    const maxX = this.classic ? this.w + 40 : this.bx1 + 70;
    const minY = this.classic ? -40 : this.by0 - 70;
    const maxY = this.classic ? this.h + 40 : this.by1 + 70;
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < minX || b.x > maxX || b.y < minY || b.y > maxY) {
        this.releaseEnemyBulletAt(i);
        continue;
      }
      if (!this.classic) {
        if (this.domeActive) {
          const dx = b.x - this.domeX;
          const dy = b.y - this.domeY;
          const rr = this.domeRadius + b.r * 0.4;
          if (dx * dx + dy * dy <= rr * rr) {
            this.burstEnemyBullet(b);
            this.releaseEnemyBulletAt(i);
            continue;
          }
        }
        if (this.barrierTimer > 0 && this.playerAlive) {
          const dx = b.x - this.px;
          const dy = b.y - this.py;
          if (dx * dx + dy * dy < 120 * 120) {
            const a = Math.atan2(dy, dx);
            const half = (this.barrierHalf * Math.PI) / 180 + 0.1;
            if (Math.abs(angleDiff(a, this.barrierAngle)) <= half) {
              this.burstEnemyBullet(b);
              this.releaseEnemyBulletAt(i);
              this.addSiegePlate(b.x, b.y);
              if (this.barrierHitCd <= 0) {
                this.barrierHitCd = 0.07;
                this.audio.clink();
              }
              continue;
            }
          }
        }
      }
      const sp = b.sprite;
      sp.x = b.x;
      sp.y = b.y;
    }
  }

  private updateDelayedShots(dt: number): void {
    for (let i = this.delayedShots.length - 1; i >= 0; i--) {
      const d = this.delayedShots[i];
      d.t -= dt;
      if (d.t > 0) continue;
      this.delayedShots.splice(i, 1);
      this.spawnPBullet({
        x: d.x,
        y: d.y,
        angle: d.angle,
        speed: d.speed,
        dmg: d.dmg,
        r: d.r,
        life: d.life,
        pierce: d.pierce,
        color: d.color,
        scaleX: 0.34,
        scaleY: 1.15,
        source: d.source,
        castId: d.castId,
        fork: d.fork,
        forkDmg: d.forkDmg,
      });
    }
  }

  private updateRibbons(dt: number): void {
    for (const r of this.ribbons) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        continue;
      }
      r.tick -= dt;
      if (r.tick > 0) continue;
      r.tick = 0.1;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active || e.kind === 'dummy' || e.kind === 'echo') continue;
        const pr = pointSegDist(e.x, e.y, r.x1, r.y1, r.x2, r.y2);
        if (pr.d < r.width * 0.5 + e.r) {
          if (e.isBoss) {
            this.damageEnemy(e, r.dmg * 0.5, e.x - pr.cx, e.y - pr.cy, { source: 'ribbon' }, true);
          } else {
            if (r.slow) e.slowT = Math.max(e.slowT, 0.45);
            this.damageEnemy(e, r.dmg, e.x - pr.cx, e.y - pr.cy, { source: 'ribbon' }, false);
          }
        }
      }
    }
  }

  private updateSpecialAreas(dt: number): void {
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;

    this.updateSkillCast(dt);

    // Bastion Citadel dome.
    if (this.domeActive) {
      this.domeTimer -= dt;
      this.domePulse -= dt;
      if (this.domePulse <= 0) {
        this.domePulse += 1.0;
        this.areaDamage(this.domeX, this.domeY, this.domeRadius, 1.5, { source: 'ult', castId: this.domeCastId }, true);
        this.fx.ring(this.domeX, this.domeY, 30, this.domeRadius, 0xffc14d, 0.42, 0.45, 0, 2.2);
        this.audio.skillReady();
      }
      if (this.domeTimer <= 0) {
        this.domeActive = false;
        this.finishUltCast(this.domeCastId);
      }
    }

    // Specter Zero Line beam.
    if (this.zeroActive) {
      this.zeroTimer -= dt;
      this.zeroAngle = lerpAngle(this.zeroAngle, this.aim, 1.65 * dt);
      this.zeroTick -= dt;
      if (this.zeroTick <= 0) {
        this.zeroTick = 0.085;
        const ex = this.px + Math.cos(this.zeroAngle) * 1500;
        const ey = this.py + Math.sin(this.zeroAngle) * 1500;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e.active) continue;
          const pr = pointSegDist(e.x, e.y, this.px, this.py, ex, ey);
          if (pr.d < 30 + e.r * 0.5) {
            this.noteUltHit(this.zeroCastId, e.uid);
            this.damageEnemy(e, 0.85, e.x - this.px, e.y - this.py, { source: 'ult', castId: this.zeroCastId }, true);
          }
        }
        for (let i = this.parts.length - 1; i >= 0; i--) {
          const p = this.parts[i];
          if (!p.active) continue;
          const pr = pointSegDist(p.x, p.y, this.px, this.py, ex, ey);
          if (pr.d < 32 + p.r) this.damagePart(p, 0.85, { source: 'ult', castId: this.zeroCastId });
        }
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
          const b = this.enemyBullets[i];
          const pr = pointSegDist(b.x, b.y, this.px, this.py, ex, ey);
          if (pr.d < 36 + b.r) {
            this.burstEnemyBullet(b);
            this.releaseEnemyBulletAt(i);
          }
        }
      }
      this.finishUltCast(this.zeroCastId);
      if (this.zeroTimer <= 0) {
        this.zeroActive = false;
        this.finishUltCast(this.zeroCastId);
      }
    }

    // Eclipse Singularity.
    if (this.singActive) {
      this.singTimer -= dt;
      const R = this.singRadius;
      for (const e of this.enemies) {
        if (!e.active || e.isBoss || e.kind === 'dummy' || e.kind === 'echo') continue;
        const dx = this.singX - e.x;
        const dy = this.singY - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d >= R + e.r) continue;
        const pull = 190 * (1 - (d / (R + e.r)) * 0.4);
        const k = Math.min(1, dt * 6);
        e.vx += ((dx / d) * pull - e.vx) * k * 0.55;
        e.vy += ((dy / d) * pull - e.vy) * k * 0.55;
      }
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        const dx = b.x - this.singX;
        const dy = b.y - this.singY;
        if (dx * dx + dy * dy <= R * R) {
          this.burstEnemyBullet(b);
          this.releaseEnemyBulletAt(i);
        }
      }
      this.singTick -= dt;
      if (this.singTick <= 0) {
        this.singTick = 0.25;
        this.areaDamage(this.singX, this.singY, R, 0.75, { source: 'ult', castId: this.singCastId }, true);
      }
      this.finishUltCast(this.singCastId);
      if (this.singTimer <= 0 && this.phase === 'active') {
        this.singActive = false;
        this.fx.ring(this.singX, this.singY, 20, R + 40, this.stats.primaryColor, 0.5, 1, 0, 3);
        this.fx.explosion(this.singX, this.singY, this.stats.primaryColor, 1.7);
        this.shake = Math.max(this.shake, 18);
        this.audio.explode(1.2);
        this.areaDamage(this.singX, this.singY, R + 40, 5.5, { source: 'ult', castId: this.singCastId }, true);
        this.finishUltCast(this.singCastId);
      }
    }

    // Kestrel Skywrite sweeps.
    if (this.skyActive) {
      let anyAlive = false;
      for (const sw of this.skySweeps) {
        if (sw.dist > sw.maxDist) continue;
        sw.dist += sw.speed * dt;
        if (sw.dist > sw.maxDist) continue;
        anyAlive = true;
        if (sw.dist <= -170) continue;
        const cs = Math.cos(sw.angle);
        const sn = Math.sin(sw.angle);
        const hx = sw.x + cs * sw.dist;
        const hy = sw.y + sn * sw.dist;
        const a0 = Math.max(-180, sw.dist - 150);
        const x1 = sw.x + cs * a0;
        const y1 = sw.y + sn * a0;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e.active || sw.hitUids.includes(e.uid)) continue;
          if (pointSegDist(e.x, e.y, x1, y1, hx, hy).d < 34 + e.r * 0.5) {
            sw.hitUids.push(e.uid);
            this.noteUltHit(this.skyCastId, e.uid);
            this.damageEnemy(e, sw.dmg, e.x - hx, e.y - hy, { source: 'ult', castId: this.skyCastId }, false);
          }
        }
        for (let i = this.parts.length - 1; i >= 0; i--) {
          const p = this.parts[i];
          if (!p.active) continue;
          if (pointSegDist(p.x, p.y, x1, y1, hx, hy).d < 34 + p.r) {
            this.damagePart(p, sw.dmg * 0.06, { source: 'ult', castId: this.skyCastId });
          }
        }
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
          const b = this.enemyBullets[i];
          if (pointSegDist(b.x, b.y, x1, y1, hx, hy).d < 38 + b.r) {
            this.burstEnemyBullet(b);
            this.releaseEnemyBulletAt(i);
          }
        }
      }
      this.finishUltCast(this.skyCastId);
      if (!anyAlive) {
        this.skyActive = false;
        this.finishUltCast(this.skyCastId);
      }
    }

    // Hive Cloudburst assault drone timer.
    if (this.cloudburstTimer > 0) {
      this.cloudburstTimer -= dt;
      if (this.cloudburstTimer <= 0) {
        this.cloudburstTimer = 0;
        for (const d of this.drones) {
          if (d.active && d.assault) d.active = false;
        }
        this.finishUltCast(this.cloudCastId);
      }
    }

    // Prism beam sweep collision is handled in boss AI; relay/links drawn elsewhere.
  }

  private updatePickups(dt: number): void {
    const magnetMul = !this.classic && this.snapshot.shipId === 'vanguard' ? 1.35 : 1;
    const wind = this.snapshot.modifiers.crosswind;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      p.age += dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.releasePickupAt(i);
        continue;
      }
      if (p.life < 2 && !p.warned) {
        p.warned = true;
        this.fx.ring(p.x, p.y, 6, 34, p.kind === 'core' ? this.stats.primaryColor : 0x86f7ff, 0.5, 0.55);
      }
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const magnet = (p.kind === 'shard' ? 155 : 135) * magnetMul;
      const collectR = p.r * (this.classic ? 1 : 1.05);
      if (this.playerAlive && dist < magnet) {
        const targetSpeed = p.kind === 'shard' ? 680 : 560;
        const k = Math.min(1, dt * 8);
        p.vx += ((dx / dist) * targetSpeed - p.vx) * k;
        p.vy += ((dy / dist) * targetSpeed - p.vy) * k;
      } else {
        if (!this.classic && wind) {
          p.vx += this.windX * 52 * dt;
          p.vy += this.windY * 52 * dt;
        }
        const f = Math.exp(-3.2 * dt);
        p.vx *= f;
        p.vy *= f;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const m = 16;
      const loX = this.classic ? m : this.bx0 + m;
      const hiX = this.classic ? this.w - m : this.bx1 - m;
      const loY = this.classic ? m : this.by0 + m;
      const hiY = this.classic ? this.h - m : this.by1 - m;
      if (p.x < loX) {
        p.x = loX;
        p.vx = Math.abs(p.vx) * 0.4;
      }
      if (p.x > hiX) {
        p.x = hiX;
        p.vx = -Math.abs(p.vx) * 0.4;
      }
      if (p.y < loY) {
        p.y = loY;
        p.vy = Math.abs(p.vy) * 0.4;
      }
      if (p.y > hiY) {
        p.y = hiY;
        p.vy = -Math.abs(p.vy) * 0.4;
      }
      if (this.playerAlive && Math.hypot(this.px - p.x, this.py - p.y) < collectR) {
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
      if (p.warned) sp.alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.t * 20));
      else if (sp.alpha !== 1) sp.alpha = 1;
    }
  }

  private collectPickup(p: PickupRec): void {
    if (p.kind === 'shard') {
      this.shardsCollected++;
      let gain = SHARD_NOVA;
      if (this.classic) {
        this.score += 20;
      } else {
        gain = SHARD_NOVA * this.stats.shardCharge * (1 + 0.1 * (this.augments.capacitor ?? 0));
      }
      const before = this.charge;
      this.charge = Math.min(NOVA_MAX, this.charge + gain);
      void before;
      if (!this.classic && (this.augments.recycler ?? 0) > 0 && this.shardsCollected % 12 === 0 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + 1);
        this.audio.heal();
        this.toast('RECYCLER — HULL +1', 'mint', 1200);
      }
      this.audio.pickup();
      this.fx.burst(p.x, p.y, {
        count: this.fxCount(4),
        speedMin: 30,
        speedMax: 150,
        lifeMin: 0.12,
        lifeMax: 0.3,
        sizeMin: 3,
        sizeMax: 7,
        colors: [0xffffff, 0x86f7ff],
        drag: 2.5,
      });
      this.ensureChargeCue();
    } else if (p.kind === 'health') {
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this.audio.heal();
      this.flash('heal');
      this.toast(before < this.hp ? 'HULL REPAIRED +1' : 'HULL ALREADY FULL', 'mint', 1300);
      this.fx.burst(this.px, this.py, {
        count: this.fxCount(18),
        speedMin: 40,
        speedMax: 260,
        lifeMin: 0.3,
        lifeMax: 0.6,
        sizeMin: 4,
        sizeMax: 12,
        colors: [0xffffff, COLORS.mint],
        drag: 2.5,
      });
    } else {
      this.activateCore();
      this.fx.burst(p.x, p.y, {
        count: this.fxCount(18),
        speedMin: 50,
        speedMax: 320,
        lifeMin: 0.25,
        lifeMax: 0.55,
        sizeMin: 4,
        sizeMax: 12,
        colors: [0xffffff, this.stats.primaryColor, this.stats.accent],
        drag: 2.5,
      });
    }
  }

  private dropPickup(kind: PickupRec['kind'], x: number, y: number, vx = 0, vy = 0): void {
    if (this.pickups.length >= MAX_PICKUPS) {
      if (kind === 'shard') {
        this.shardsCollected++;
        if (this.classic) {
          this.score += 20;
          this.charge = Math.min(NOVA_MAX, this.charge + SHARD_NOVA);
        } else {
          const gain = SHARD_NOVA * this.stats.shardCharge * (1 + 0.1 * (this.augments.capacitor ?? 0));
          this.charge = Math.min(NOVA_MAX, this.charge + gain);
        }
      }
      return;
    }
    this.acquirePickup(kind, x, y, vx, vy);
  }

  private ensureChargeCue(): void {
    if (this.classic) {
      if (this.charge >= NOVA_MAX && !this.novaReadyNotified) {
        this.novaReadyNotified = true;
        this.audio.ready();
        this.toast('NOVA READY — PRESS E', 'cyan', 1800);
        this.fx.ring(this.px, this.py, 20, 110, COLORS.cyan, 0.45, 0.7);
      } else if (this.charge < NOVA_MAX) {
        this.novaReadyNotified = false;
      }
      return;
    }
    if (this.snapshot.ultMode === 'infinite') {
      this.chargeReadyNotified = true;
      return;
    }
    if (this.charge >= NOVA_MAX && !this.chargeReadyNotified) {
      this.chargeReadyNotified = true;
      this.audio.ultReady();
      this.toast(`${SHIPS[this.snapshot.shipId].ultName.toUpperCase()} READY — PRESS E`, 'cyan', 1800);
      this.fx.ring(this.px, this.py, 20, 110, this.stats.primaryColor, 0.45, 0.7);
    } else if (this.charge < NOVA_MAX) {
      this.chargeReadyNotified = false;
    }
  }

  // -------------------------------------------------------------------------
  // Core cadence
  // -------------------------------------------------------------------------

  private isHazardAt(x: number, y: number, pad: number): boolean {
    for (const i of this.ice) {
      if (!i.active) continue;
      if (Math.hypot(i.x - x, i.y - y) < i.r + pad) return true;
    }
    for (const v of this.vents) {
      if (!v.active) continue;
      if (Math.hypot(v.x - x, v.y - y) < v.r + pad) return true;
    }
    for (const pl of this.pulls) {
      if (!pl.active || pl.state === 0) continue;
      if (Math.hypot(pl.x - x, pl.y - y) < pl.r * 0.8 + pad) return true;
    }
    return false;
  }

  private spawnCorePickup(): void {
    const cx = this.arenaCx();
    const cy = this.by0 + this.boundsH * 0.42;
    let x = cx;
    let y = cy;
    for (let tries = 0; tries < 18; tries++) {
      const tx = this.lootRng.range(this.bx0 + 100, this.bx1 - 100);
      const ty = this.lootRng.range(this.by0 + 100, this.by1 - 100);
      if (this.isHazardAt(tx, ty, 80)) continue;
      if (Math.hypot(tx - this.px, ty - this.py) < 120 && tries < 14) continue;
      x = tx;
      y = ty;
      break;
    }
    if (this.isHazardAt(x, y, 70)) {
      x = clamp(cx, this.bx0 + 100, this.bx1 - 100);
      y = clamp(cy, this.by0 + 100, this.by1 - 100);
    }
    this.dropPickup('core', x, y, 0, 0);
    this.fx.ring(x, y, 10, 90, this.stats.primaryColor, 0.6, 0.7, 0, 2.2);
    this.fx.ring(x, y, 6, 50, 0xffffff, 0.4, 0.5, 0.08, 2);
    this.audio.core();
  }

  private updateCoreCadence(dt: number): void {
    if (this.classic || this.snapshot.coreDrops === false) return;
    if (this.phase !== 'active') return;
    const scripted = this.snapshot.scriptedCores;
    if (scripted && this.scriptedCoreIdx < scripted.length) {
      while (this.scriptedCoreIdx < scripted.length && this.activeTime >= scripted[this.scriptedCoreIdx]) {
        this.scriptedCoreIdx++;
        this.ensureCorePickup();
        this.coreSpawnTimer = 40;
      }
    }
    this.coreSpawnTimer -= dt;
    if (this.coreSpawnTimer <= 0) {
      this.coreSpawnTimer = 40;
      if (!this.pickups.some((p) => p.active && p.kind === 'core')) {
        this.ensureCorePickup();
      } else {
        this.coreSpawnTimer = 5;
      }
    }
  }

  private ensureCorePickup(): void {
    if (this.pickups.length >= MAX_PICKUPS) return;
    this.spawnCorePickup();
  }

  // -------------------------------------------------------------------------
  // Hazards
  // -------------------------------------------------------------------------

  private setupHazards(): void {
    this.hazardInit = true;
    const kind = this.snapshot.hazard;
    if (kind === 'none' || this.classic || this.isRange()) {
      this.hazardKind = 'none';
      return;
    }
    this.hazardKind = kind;
    if (kind === 'ice') this.spawnIceSet(3, false);
    else if (kind === 'vents') this.spawnVentSet(3, false);
    else if (kind === 'gravity') this.pullSpawnTimer = 1.4;
    else if (kind === 'cycle') {
      this.crownIndex = 0;
      this.crownTimer = 15;
      this.crownKind = 'ice';
      this.applyCrownHazard();
    }
  }

  private applyCrownHazard(): void {
    for (let i = this.ice.length - 1; i >= 0; i--) {
      if (!this.ice[i].temp) continue;
      const ic = this.ice[i];
      if (ic.sprite.parent) ic.sprite.parent.removeChild(ic.sprite);
      ic.sprite.destroy();
      this.ice.splice(i, 1);
    }
    for (let i = this.vents.length - 1; i >= 0; i--) {
      if (this.vents[i].temp) this.vents.splice(i, 1);
    }
    for (let i = this.pulls.length - 1; i >= 0; i--) {
      if (this.pulls[i].temp) this.pulls.splice(i, 1);
    }
    const kinds: Array<'ice' | 'vents' | 'gravity'> = ['ice', 'vents', 'gravity'];
    this.crownKind = kinds[this.crownIndex % kinds.length];
    this.crownTimer = 15;
    if (this.crownKind === 'ice') {
      this.spawnIceSet(3, true);
      this.toast('CROWN ARRAY · DRIFTING ICE', 'cyan', 1200);
    } else if (this.crownKind === 'vents') {
      this.spawnVentSet(2, true);
      this.toast('CROWN ARRAY · VENT PULSE', 'amber', 1200);
    } else {
      this.pullSpawnTimer = 0.4;
      this.toast('CROWN ARRAY · GRAVITY WELL', 'violet', 1200);
    }
  }

  private spawnIceSet(count: number, temp: boolean): void {
    for (let k = 0; k < count; k++) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries++) {
        x = this.hazardRng.range(this.bx0 + 150, this.bx1 - 150);
        y = this.hazardRng.range(this.by0 + 130, this.by1 - 130);
        if (Math.hypot(x - this.px, y - this.py) > 150) break;
      }
      const r = this.hazardRng.range(22, 32);
      const a = this.hazardRng.range(0, TAU);
      const sp = this.hazardRng.range(34, 58);
      const sprite = new Sprite(this.textures.mirror);
      sprite.anchor.set(0.5);
      sprite.tint = 0xbfefff;
      sprite.alpha = 0.88;
      sprite.scale.set((r / 16) * 0.5);
      sprite.rotation = this.hazardRng.range(0, TAU);
      sprite.x = x;
      sprite.y = y;
      this.hazardLayer.addChild(sprite);
      this.ice.push({
        active: true,
        x,
        y,
        r,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        rot: sprite.rotation,
        rotSpeed: this.hazardRng.range(-0.7, 0.7),
        temp,
        sprite,
      });
    }
  }

  private spawnVentSet(count: number, temp: boolean): void {
    const cx = this.arenaCx();
    const cy = this.by0 + this.boundsH * 0.5;
    const spots: Array<{ x: number; y: number }> = [];
    if (this.hazardKind === 'cycle') {
      const a = this.hazardRng.range(0, TAU);
      for (let i = 0; i < count; i++) {
        const ang = a + (i / count) * TAU;
        spots.push({
          x: clamp(cx + Math.cos(ang) * this.boundsW * 0.26, this.bx0 + 170, this.bx1 - 170),
          y: clamp(cy + Math.sin(ang) * this.boundsH * 0.24, this.by0 + 160, this.by1 - 160),
        });
      }
    } else {
      spots.push({ x: cx - 450, y: cy - 150 }, { x: cx + 10, y: cy + 215 }, { x: cx + 450, y: cy - 150 });
    }
    for (let i = 0; i < spots.length; i++) {
      const p = spots[i];
      this.vents.push({
        active: true,
        x: clamp(p.x, this.bx0 + 160, this.bx1 - 160),
        y: clamp(p.y, this.by0 + 150, this.by1 - 150),
        r: 138,
        timer: 1.4 + i * 1.5 + this.hazardRng.range(0, 0.4),
        cycle: 4.8,
        state: 0,
        temp,
      });
    }
  }

  private spawnPull(temp: boolean): void {
    let x = this.arenaCx();
    let y = this.by0 + this.boundsH * 0.5;
    for (let tries = 0; tries < 12; tries++) {
      const tx = this.hazardRng.range(this.bx0 + 190, this.bx1 - 190);
      const ty = this.hazardRng.range(this.by0 + 170, this.by1 - 170);
      if (Math.hypot(tx - this.px, ty - this.py) < 110 && tries < 9) continue;
      x = tx;
      y = ty;
      break;
    }
    this.pulls.push({
      active: true,
      x,
      y,
      r: 185,
      timer: 1.0,
      state: 1,
      activeDur: 2.2,
      temp,
    });
    this.fx.ring(x, y, 20, 185, 0xb48cff, 0.55, 0.4, 0, 1.6);
    this.audio.warning();
  }

  private updateHazards(dt: number): void {
    if (this.classic || this.snapshot.hazard === 'none' || this.isRange()) return;
    if (!this.hazardInit) this.setupHazards();
    if (this.hazardKind === 'none') return;

    // Ice drift + gentle push on the player.
    for (const ic of this.ice) {
      if (!ic.active) continue;
      ic.x += ic.vx * dt;
      ic.y += ic.vy * dt;
      ic.rot += ic.rotSpeed * dt;
      const loX = this.bx0 + ic.r + 8;
      const hiX = this.bx1 - ic.r - 8;
      const loY = this.by0 + ic.r + 8;
      const hiY = this.by1 - ic.r - 8;
      if (ic.x < loX) {
        ic.x = loX;
        ic.vx = Math.abs(ic.vx);
      } else if (ic.x > hiX) {
        ic.x = hiX;
        ic.vx = -Math.abs(ic.vx);
      }
      if (ic.y < loY) {
        ic.y = loY;
        ic.vy = Math.abs(ic.vy);
      } else if (ic.y > hiY) {
        ic.y = hiY;
        ic.vy = -Math.abs(ic.vy);
      }
      ic.sprite.x = ic.x;
      ic.sprite.y = ic.y;
      ic.sprite.rotation = ic.rot;
      if (this.playerAlive) {
        const dx = this.px - ic.x;
        const dy = this.py - ic.y;
        const rr = ic.r + PLAYER_RADIUS;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const push = rr - d;
          this.px += (dx / d) * push;
          this.py += (dy / d) * push;
        }
      }
    }

    // Vents.
    for (const v of this.vents) {
      if (!v.active) continue;
      v.timer -= dt;
      if (v.state === 0 && v.timer <= 0) {
        v.state = 1;
        v.timer = 0.95;
        this.audio.warning();
        this.fx.ring(v.x, v.y, v.r * 0.3, v.r, 0xffb14d, 0.5, 0.4, 0, 1.6);
      } else if (v.state === 1 && v.timer <= 0) {
        v.state = 2;
        v.timer = 0.32;
        this.fx.ring(v.x, v.y, 20, v.r, 0xff6a3d, 0.4, 0.8, 0, 2.4);
        this.fx.burst(v.x, v.y, {
          count: this.fxCount(14),
          speedMin: 60,
          speedMax: 320,
          lifeMin: 0.2,
          lifeMax: 0.45,
          sizeMin: 4,
          sizeMax: 11,
          colors: [0xffffff, 0xffb14d, 0xff6a3d],
          drag: 2.4,
        });
        this.audio.explode(0.55);
        if (this.playerAlive) {
          const d = Math.hypot(this.px - v.x, this.py - v.y);
          if (d < v.r + HIT_R * 0.5) {
            const hurt = this.hurtPlayer(v.x, v.y, 1, 'Hull destroyed by forge vents.');
            if (hurt) this.ventsHit++;
            if (this.phase !== 'active') return;
          }
        }
      } else if (v.state === 2 && v.timer <= 0) {
        v.state = 0;
        v.timer = v.cycle;
      }
    }

    // Pull fields.
    if (this.hazardKind === 'gravity' || (this.hazardKind === 'cycle' && this.crownKind === 'gravity')) {
      this.pullSpawnTimer -= dt;
      if (this.pullSpawnTimer <= 0) {
        const activeCount = this.pulls.filter((p) => p.active).length;
        const maxPulls = this.hazardKind === 'cycle' ? 1 : 2;
        if (activeCount < maxPulls) this.spawnPull(this.hazardKind === 'cycle');
        this.pullSpawnTimer = this.hazardKind === 'cycle' ? 5.4 : 4.2;
      }
    }
    for (let i = this.pulls.length - 1; i >= 0; i--) {
      const pl = this.pulls[i];
      if (!pl.active) continue;
      pl.timer -= dt;
      if (pl.timer > 0) continue;
      if (pl.state === 1) {
        pl.state = 2;
        pl.timer = pl.activeDur;
        this.fx.ring(pl.x, pl.y, pl.r * 0.4, pl.r, 0xb48cff, 0.4, 0.7, 0, 2);
      } else {
        pl.active = false;
        this.pulls.splice(i, 1);
      }
    }

    // Crown alternation.
    if (this.hazardKind === 'cycle') {
      this.crownTimer -= dt;
      if (this.crownTimer <= 0) {
        this.crownIndex++;
        this.applyCrownHazard();
      }
    }
  }

  private updateParts(dt: number): void {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      if (!p.active) continue;
      if (p.flash > 0) p.flash -= dt;
      if (p.t > 0) p.t -= dt;
      // Drop parts if owner boss is gone.
      let ownerAlive = false;
      for (const e of this.enemies) {
        if (e.active && e.isBoss && e.bossId === p.owner) {
          ownerAlive = true;
          break;
        }
      }
      if (!ownerAlive) {
        this.releasePartAt(i);
        continue;
      }
      const sp = p.sprite;
      sp.x = p.x;
      sp.y = p.y;
      const flash = p.flash > 0;
      sp.alpha = flash ? 0.85 : 0.95;
      if (p.type === 'mirror') {
        sp.tint = flash ? 0xffffff : 0xe8fbff;
        sp.rotation = Math.sin(p.t * 2 + p.angle) * 0.18;
      } else if (p.type === 'vent') {
        sp.tint = flash ? 0xffffff : 0xffb14d;
        sp.rotation += dt * 0.7;
      } else {
        sp.tint = flash ? 0xffffff : 0xffe8a8;
        sp.rotation -= dt * 0.5;
      }
    }
  }

  private pendingBossRushKill = false;

  // =========================================================================
  // COMPLETION METHODS (written to finish the interrupted engine file)
  // =========================================================================

  private computeRangeStats(): { dps: number; hits: number; ttk: number | null } | null {
    if (this.snapshot.scenario !== 'range') return this.rangeStats;
    const cutoff = this.activeTime - 5;
    let sum = 0;
    for (const d of this.dmgLog) if (d.t >= cutoff) sum += d.dmg;
    const span = Math.max(1, Math.min(5, this.activeTime - this.rangeResetAt));
    const stats = { dps: sum / span, hits: this.rangeHits, ttk: this.dummyLastTtk };
    this.rangeStats = stats;
    return stats;
  }

  private spawnEntries(
    entries: SpawnEntry[],
    opts: { required?: boolean; guard?: boolean; lane?: Lane | null; target?: boolean } = {},
  ): void {
    for (const entry of entries) {
      const count = Math.max(1, entry.count ?? 1);
      for (let i = 0; i < count; i++) {
        if (entry.kind === 'boss' || entry.kind === 'dummy') continue;
        const guardRaider = opts.guard === true && entry.kind === 'raider';
        const lane = guardRaider ? (opts.lane ?? null) : null;
        const targeted = entry.target === true || opts.target === true;
        const required = (opts.required === true || targeted) && entry.kind !== 'echo';
        const mandatory = required || targeted;
        if (!mandatory && this.enemies.length >= MAX_ENEMIES) {
          this.spawnQueue.push({
            kind: entry.kind,
            delay: 0,
            elite: entry.elite ?? null,
            tx: entry.tx,
            ty: entry.ty,
            spread: entry.spread,
            required: false,
            targeted: false,
            lane,
            guardRaider,
            hpMul: this.waveHpMul,
            speedMul: this.waveSpeedMul,
          });
          continue;
        }
        const e = this.spawnEnemy(entry.kind, {
          elite: entry.elite ?? null,
          tx: entry.tx,
          ty: entry.ty,
          spread: entry.spread,
          required,
          targeted,
          lane,
          guardRaider,
          hpMul: this.waveHpMul,
          speedMul: this.waveSpeedMul,
        });
        if (!e && mandatory) {
          this.spawnQueue.push({
            kind: entry.kind,
            delay: 0,
            elite: entry.elite ?? null,
            tx: entry.tx,
            ty: entry.ty,
            spread: entry.spread,
            required,
            targeted,
            lane,
            guardRaider,
            hpMul: this.waveHpMul,
            speedMul: this.waveSpeedMul,
          });
          continue;
        }
        if (e && targeted) {
          this.fx.ring(e.x, e.y, 16, 74, COLORS.pink, 0.5, 0.8);
        }
      }
    }
  }

  private startMissionStage(): void {
    const mission = this.mission;
    if (!mission) return;
    const st = mission.stages[this.stageIndex];
    if (!st) return;
    this.stagePhase = 'running';
    this.stageTime = 0;
    this.stageComplete = false;
    this.bossSpawnedForStage = false;
    this.missionCleanupDone = false;
    this.formationIndex = 0;
    this.formationActive = false;
    this.formationClearedPending = false;
    this.formationPending = [];
    this.formationEntriesCount = 0;
    this.currentFormation = null;
    this.formationGap = 0.8;
    this.huntSpawned = [];
    this.huntSpawnedCount = 0;
    this.huntKilled = 0;
    this.huntTargetsTotal = 0;
    this.huntTimeLimit = 0;
    this.huntNextIn = 0.6;
    this.huntTargetAlive = false;
    this.remainingHuntRespawns = 0;
    this.huntSupportTimer = 4;
    this.huntSupportToggle = false;
    this.linkNodes = [];
    this.linkNodeTime = 4;
    this.holdDuration = 0;
    this.relayVisible = false;
    this.relayHp = 0;
    this.relayMax = 0;
    this.guardWarned = false;
    this.holdDone = false;
    this.pulseList = [];
    this.pulsesFired = [];
    this.spawnQueue.length = 0;
    this.formationPending.length = 0;

    const pulseStages = st.type === 'hold' || st.type === 'link' || st.type === 'guard' || st.type === 'hunt';
    if (pulseStages) {
      const pulses = st.pulses;
      this.pulseList = pulses.slice().sort((a, b) => a.at - b.at);
      this.pulsesFired = this.pulseList.map(() => false);
    }

    if (this.stageIndex > 0) {
      this.banner(stageLabel(st).toUpperCase(), mission.name.toUpperCase(), 'stage');
    }

    switch (st.type) {
      case 'sweep':
        this.formationGap = 0.8;
        break;
      case 'hold':
        this.holdDuration = st.duration;
        this.holdDone = false;
        break;
      case 'link': {
        const n = Math.max(1, st.nodes);
        this.linkNodeTime = Math.max(0.5, st.nodeTime);
        const cx = this.arenaCx();
        const cy = this.arenaCy();
        const rx = Math.max(140, this.boundsW * 0.27);
        const ry = Math.max(120, this.boundsH * 0.26);
        const startA = this.encRng.next() * TAU;
        this.linkNodes = [];
        for (let i = 0; i < n; i++) {
          const a = startA + (i / n) * TAU;
          this.linkNodes.push({
            x: clamp(cx + Math.cos(a) * rx, this.bx0 + 76, this.bx1 - 76),
            y: clamp(cy + Math.sin(a) * ry, this.by0 + 70, this.by1 - 70),
            progress: 0,
            done: false,
          });
        }
        break;
      }
      case 'guard':
        this.relayMax = Math.max(1, st.relayHp);
        this.relayHp = this.relayMax;
        this.relayMin = Math.min(this.relayMin, this.relayHp);
        this.relayX = this.arenaCx();
        this.relayY = this.by0 + this.boundsH * 0.5;
        this.relayVisible = true;
        this.guardWarned = false;
        this.fx.ring(this.relayX, this.relayY, 18, 120, COLORS.cyan, 0.5, 0.8);
        this.toast('DEFEND THE RELAY', 'cyan', 1400);
        break;
      case 'hunt':
        this.huntTimeLimit = st.timeLimit;
        this.huntTargetsTotal = st.targets.length;
        this.huntSpawned = st.targets.map(() => false);
        this.huntSpawnedCount = 0;
        this.huntKilled = 0;
        this.huntNextIn = 0.6;
        this.huntTargetAlive = false;
        break;
      case 'duel':
        this.spawnBossById(st.boss, 1, 1);
        break;
    }
  }

  private completeMissionStage(): void {
    const mission = this.mission;
    if (!mission || this.stagePhase !== 'running') return;
    const st = mission.stages[this.stageIndex];
    if (!st) return;
    this.stagePhase = 'gap';
    this.stageComplete = true;
    this.currentStageResultLabel = stageLabel(st);
    this.stageResults.push({ label: this.currentStageResultLabel, done: true });
    this.fx.ring(this.px, this.py, 24, 240, COLORS.mint, 0.6, 0.55, 0, 2.4);
    this.audio.waveClear();
    this.toast(`${stageLabel(st).toUpperCase()} COMPLETE`, 'mint', 1500);

    this.spawnQueue.length = 0;
    this.formationPending.length = 0;
    this.pulseList = [];
    this.relayVisible = false;
    this.relayHp = 0;
    this.linkNodes = [];
    this.formationActive = false;
    this.currentFormation = null;
    this.skySweeps.length = 0;
    this.delayedShots.length = 0;
    this.relayVisible = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      this.fx.burst(e.x, e.y, {
        count: this.fxCount(5),
        speedMin: 30,
        speedMax: 160,
        lifeMin: 0.15,
        lifeMax: 0.35,
        sizeMin: 3,
        sizeMax: 8,
        colors: [0xffffff, e.color],
        drag: 2.4,
      });
      this.releaseAndRemoveEnemyAt(i);
    }
    this.clearEnemyBullets(true);
    this.clearParts();
    for (const r of this.ribbons) r.active = false;
    this.bossWaveActive = false;

    this.stageDelay = 1.35;
    if (this.stageIndex + 1 >= mission.stages.length) {
      this.missionCleanupDone = true;
      const reason = mission.isBoss
        ? `${mission.name} cleared — station ${mission.station} restored.`
        : `${mission.name} cleared.`;
      this.finishRun(true, 'complete', reason);
      return;
    }
    this.stageIndex++;
  }

  private updateTutorialHints(): void {
    if (!this.tutorial || !this.hintsEnabled) return;
    if (this.tutorialHintStage === 0) {
      this.setHint('move', 'MOVE — WASD OR ARROWS');
      if (this.tutMoved > 55) {
        this.clearHint('move');
        this.tutorialHintStage = 1;
      }
    } else if (this.tutorialHintStage === 1) {
      this.setHint('aim', 'AIM WITH MOUSE · HOLD FIRE TO SHOOT');
      if (this.tutShots >= 5) {
        this.clearHint('aim');
        this.tutorialHintStage = 2;
      }
    } else if (this.tutorialHintStage === 2) {
      this.setHint('dash', 'PHASE DASH — SHIFT OR RIGHT MOUSE');
      if (this.tutDashed) {
        this.clearHint('dash');
        this.tutorialHintStage = 3;
      }
    } else if (this.tutorialHintStage === 3) {
      this.setHint('core', 'GRAB THE CORE — SHIP POWER-UP');
      if (this.tutCoreCollected) {
        this.clearHint('core');
        this.tutorialHintStage = 4;
      }
    } else if (this.tutorialHintStage === 4) {
      this.setHint('ult', 'ULTIMATE READY — PRESS E');
      if (this.ultsCast > 0) {
        this.clearHint('ult');
        this.tutorialHintStage = 5;
      }
    }
  }

  private updateMissionDirector(dt: number): void {
    const mission = this.mission;
    if (!mission || this.phase !== 'active') return;
    if (this.stagePhase === 'idle' || this.stagePhase === 'gap') {
      this.stageDelay -= dt;
      if (this.stageDelay <= 0) {
        if (this.stageIndex >= mission.stages.length) {
          this.finishRun(true, 'complete', `${mission.name} cleared.`);
          return;
        }
        this.startMissionStage();
      }
      return;
    }
    if (this.stagePhase !== 'running') return;
    const st = mission.stages[this.stageIndex];
    if (!st) return;
    this.stageTime += dt;
    if (this.tutorial) this.updateTutorialHints();

    // Timed pulses.
    for (let i = 0; i < this.pulseList.length; i++) {
      if (this.pulsesFired[i]) continue;
      const pulse = this.pulseList[i];
      if (this.stageTime >= pulse.at) {
        this.pulsesFired[i] = true;
        const guard = st.type === 'guard';
        this.spawnEntries(pulse.entries, { guard, lane: pulse.lane ?? null });
      }
    }

    switch (st.type) {
      case 'sweep': {
        if (!this.formationActive) {
          if (this.formationIndex >= st.formations.length) {
            this.completeMissionStage();
            return;
          }
          this.formationGap -= dt;
          if (this.formationGap <= 0) {
            const form = st.formations[this.formationIndex];
            this.currentFormation = form;
            this.formationActive = true;
            this.formationEntriesCount = form.entries.reduce((n, e) => n + Math.max(1, e.count ?? 1), 0);
            this.spawnEntries(form.entries, { required: true });
            this.formationGap = 0;
          }
        }
        break;
      }
      case 'hold': {
        break;
      }
      case 'link': {
        const node = this.linkNodes.find((n) => !n.done);
        if (!node) {
          this.completeMissionStage();
          return;
        }
        if (this.playerAlive && Math.hypot(this.px - node.x, this.py - node.y) <= 48) {
          node.progress = Math.min(this.linkNodeTime, node.progress + dt);
          if (node.progress >= this.linkNodeTime) {
            node.done = true;
            this.fx.ring(node.x, node.y, 16, 92, this.stats.primaryColor, 0.42, 0.85);
            this.audio.waveClear();
            const done = this.linkNodes.filter((n) => n.done).length;
            this.toast(`NODE ${done}/${this.linkNodes.length} LINKED`, 'mint', 1400);
          }
        }
        break;
      }
      case 'guard': {
        break;
      }
      case 'hunt': {
        this.huntNextIn -= dt;
        if (this.huntNextIn <= 0 && this.huntSpawnedCount < st.targets.length) {
          const entry = st.targets[this.huntSpawnedCount];
          if (entry) {
            this.huntSpawned[this.huntSpawnedCount] = true;
            this.huntSpawnedCount++;
            this.huntNextIn = Math.max(0.2, st.targetGap);
            this.spawnEntries([{ ...entry, target: true }], { required: true });
            this.audio.warning();
            this.toast('MARKED TARGET INBOUND', 'pink', 1200);
          }
        }
        this.huntTargetAlive = this.enemies.some((e) => e.active && e.targeted && e.kind !== 'echo');
        const pulsesDone = this.pulseList.length === 0 || this.pulsesFired.every((v) => v);
        if (pulsesDone && this.huntKilled < st.targets.length) {
          this.huntSupportTimer -= dt;
          if (this.huntSupportTimer <= 0) {
            this.huntSupportTimer = 4.5;
            const kind: EnemyKind = this.huntSupportToggle ? 'darter' : 'grunt';
            this.huntSupportToggle = !this.huntSupportToggle;
            for (let k = 0; k < 2; k++) {
              const sup = this.spawnEnemy(kind, { hpMul: this.waveHpMul, speedMul: this.waveSpeedMul });
              if (sup) {
                sup.score = 0;
                sup.shards = 0;
              }
            }
          }
        }
        break;
      }
      case 'duel':
        break;
    }
  }

  private updateMissionPost(_dt: number): void {
    const mission = this.mission;
    if (!mission || this.phase !== 'active' || this.stagePhase !== 'running') return;
    const st = mission.stages[this.stageIndex];
    if (!st) return;

    if (st.type === 'sweep') {
      if (!this.formationActive) return;
      const anyRequired = this.enemies.some((e) => e.active && e.required && e.kind !== 'echo');
      if (this.spawnQueue.length > 0 || anyRequired) return;
      const form = this.currentFormation;
      this.currentFormation = null;
      this.formationActive = false;
      if (form) {
        if (form.reward === 'core') {
          this.ensureCorePickup();
          this.toast('GUARANTEED CORE DROP', 'cyan', 1400);
        } else if (form.reward === 'shards') {
          const n = Math.max(0, form.shardBonus ?? 0);
          const bx = this.lastKillX || this.arenaCx();
          const by = this.lastKillY || this.arenaCy();
          for (let i = 0; i < n; i++) {
            const a = rand(0, TAU);
            const sp = rand(70, 230);
            this.dropPickup(
              'shard',
              clamp(bx + rand(-16, 16), this.bx0 + 20, this.bx1 - 20),
              clamp(by + rand(-16, 16), this.by0 + 20, this.by1 - 20),
              Math.cos(a) * sp,
              Math.sin(a) * sp,
            );
          }
        }
      }
      this.formationIndex++;
      if (this.formationIndex >= st.formations.length) {
        this.completeMissionStage();
        return;
      }
      this.formationGap = st.gap ?? 0.8;
      this.audio.waveClear();
      return;
    }

    if (st.type === 'duel') {
      if (this.bossSpawnedForStage && !this.enemies.some((e) => e.active && e.isBoss)) {
        this.completeMissionStage();
      }
      return;
    }

    if (st.type === 'hold') {
      if (!this.holdDone && this.stageTime >= st.duration) {
        this.holdDone = true;
        this.toast('HOLD COMPLETE — SURVIVORS RETREAT', 'mint', 1500);
        this.completeMissionStage();
      }
      return;
    }

    if (st.type === 'link') {
      if (this.linkNodes.length > 0 && this.linkNodes.every((n) => n.done)) {
        this.completeMissionStage();
      }
      return;
    }

    if (st.type === 'guard') {
      if (this.stageTime >= st.duration && this.relayHp > 0) {
        this.completeMissionStage();
      }
      return;
    }

    if (st.type === 'hunt') {
      if (this.huntKilled >= st.targets.length) {
        this.completeMissionStage();
        return;
      }
      if (this.stageTime >= st.timeLimit) {
        this.finishCause = 'Hunt timer expired.';
        this.finishRun(false, 'timeout', 'Hunt timer expired.');
      }
    }
  }

  private updateBossRushPost(): void {
    if (this.snapshot.scenario !== 'bossrush' || !this.pendingBossRushKill) return;
    this.pendingBossRushKill = false;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active) continue;
      this.fx.burst(e.x, e.y, {
        count: this.fxCount(4),
        speedMin: 30,
        speedMax: 160,
        lifeMin: 0.15,
        lifeMax: 0.35,
        sizeMin: 3,
        sizeMax: 8,
        colors: [0xffffff, e.color],
        drag: 2.4,
      });
      this.releaseAndRemoveEnemyAt(i);
    }
    this.spawnQueue.length = 0;
    this.clearEnemyBullets(true);
    this.clearTemporaryEffectsForBossKill();
    this.skillCooldown = 0;
    this.skillReadyNotified = true;
    if (this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + 1);
      this.audio.heal();
      this.toast('HULL RESTORED +1', 'mint', 1300);
    }
    if (this.gateIndex >= this.bossList.length) {
      this.bossRushCleared = true;
      this.finishRun(true, 'complete', 'Gauntlet cleared.');
    } else {
      this.openGate();
    }
    this.updateHudView();
  }

  private clearTemporaryEffectsForBossKill(): void {
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) this.releaseEnemyBulletAt(i);
    this.clearParts();
    for (const r of this.ribbons) r.active = false;
    this.skySweeps.length = 0;
    this.delayedShots.length = 0;
    this.domeActive = false;
    this.zeroActive = false;
    this.singActive = false;
    this.skyActive = false;
    this.cloudburstTimer = 0;
    this.clearSkillState();
    this.dashHitUids.clear();
    this.coreTimer = 0;
    this.coreWarned = false;
    this.skillCooldown = 0;
    this.skillReadyNotified = true;
    this.tetherState = 0;
    this.tetherTimer = 0;
    this.tetherCd = 2.8;
    this.slowTimer = 0;
    this.hitstop = 0;
    this.resonanceHits.clear();
    this.freshInput();
    this.iframes = Math.max(this.iframes, 0.6);
    this.initDrones();
  }

  private hurtPlayer(sourceX: number, sourceY: number, dmg: number, cause: string): boolean {
    if (!this.playerAlive || this.phase !== 'active') return false;
    if (this.iframes > 0) return false;
    if (!this.snapshot.hullDamage) return false;

    // Bastion Plating blocks one hit after 15 s without damage.
    if (this.snapshot.shipId === 'bastion' && this.platingReady) {
      this.platingReady = false;
      this.platTimer = 0;
      this.iframes = Math.max(this.iframes, 0.5);
      this.audio.clink();
      this.fx.ring(this.px, this.py, 16, 70, 0xffc14d, 0.35, 0.85);
      this.toast('PLATING ABSORBED THE HIT', 'amber', 1200);
      return true;
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.hitsTaken += 1;
    this.hullLostTotal += dmg;
    if (this.snapshot.shipId === 'bastion') {
      this.platTimer = 0;
      this.platingReady = false;
    }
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
    this.flash('hurt');

    if (this.hp <= 0) {
      this.playerAlive = false;
      this.playerSprite.visible = false;
      this.playerAura.visible = false;
      this.clearSkillState();
      this.slowTimer = 1.25;
      this.hitstop = Math.max(this.hitstop, 0.08);
      this.shake = Math.max(this.shake, 30);
      this.fx.explosion(this.px, this.py, this.stats.primaryColor, 2.2);
      this.fx.explosion(this.px, this.py, COLORS.pink, 1.3);
      this.fx.ring(this.px, this.py, 20, 520, this.stats.primaryColor, 0.9, 1, 0, 2.5);
      this.fx.ring(this.px, this.py, 10, 340, 0xffffff, 0.6, 0.8, 0.08, 2.5);
      this.fx.burst(this.px, this.py, {
        count: this.fxCount(80),
        speedMin: 120,
        speedMax: 720,
        lifeMin: 0.4,
        lifeMax: 1.1,
        sizeMin: 4,
        sizeMax: 18,
        colors: [0xffffff, this.stats.primaryColor, COLORS.pink],
        drag: 2.2,
        endScale: 0.04,
      });
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        this.burstEnemyBullet(this.enemyBullets[i]);
        this.releaseEnemyBulletAt(i);
      }
      this.audio.explode(1.6);
      this.finishRun(false, 'death', cause);
      return true;
    }
    if (this.hp === 1) this.toast('HULL CRITICAL', 'pink', 1300);
    return true;
  }

  private dissolveEcho(e: EnemyRec): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    const ex = e.x;
    const ey = e.y;
    const col = e.color;
    this.releaseAndRemoveEnemyAt(idx);
    this.decoyHits += 1;
    this.fx.ring(ex, ey, 8, 42, col, 0.25, 0.6);
    this.fx.burst(ex, ey, {
      count: this.fxCount(8),
      speedMin: 20,
      speedMax: 150,
      lifeMin: 0.15,
      lifeMax: 0.35,
      sizeMin: 3,
      sizeMax: 8,
      colors: [0xffffff, col],
      drag: 2.5,
    });
    this.audio.clink();
  }

  private damageDummy(e: EnemyRec, dmg: number, ctx: DamageCtx): void {
    const dealt = Math.min(e.hp, Math.max(0, dmg));
    if (dealt <= 0) return;
    e.hp -= dealt;
    e.flash = 0.09;
    e.hitPunch = 1;
    this.rangeHits++;
    if (this.dummyDamageStart === null) this.dummyDamageStart = this.activeTime;
    if (this.rangeFirstHitAt === null) this.rangeFirstHitAt = this.activeTime;
    this.dmgLog.push({ t: this.activeTime, dmg: dealt });
    if (this.dmgLog.length > 900) this.dmgLog.splice(0, this.dmgLog.length - 900);
    this.damageBy[ctx.source] = (this.damageBy[ctx.source] ?? 0) + dealt;
    this.audio.hit();
    this.fx.hitSpark(e.x, e.y, e.color, Math.random() * TAU);
    if (e.hp <= 0.0001) {
      this.dummyLastTtk = this.activeTime - (this.dummyDamageStart ?? this.activeTime);
      const idx = this.enemies.indexOf(e);
      if (idx >= 0) this.releaseAndRemoveEnemyAt(idx);
      this.dummyUid = 0;
      this.dummyRespawn = 1.2;
      this.fx.explosion(e.x, e.y, 0x5df2ff, 1.2);
      this.audio.explode(0.4);
      this.updateHudView();
    }
  }

  private damageEnemy(e: EnemyRec, dmg: number, dx: number, dy: number, ctx: DamageCtx, isDot = false): void {
    if (!e.active) return;
    if (e.kind === 'echo') {
      this.dissolveEcho(e);
      return;
    }
    if (!Number.isFinite(dmg) || dmg <= 0) return;
    if (e.isBoss && e.bossId === 'choir' && e.bState === 90) return;
    // Add the direct bonus before armor and phase gates, never as a second lethal hit.
    let resonant = false;
    if (!isDot && ctx.source === 'primary' && !ctx.noResonance && this.snapshot.shipId === 'eclipse') {
      const hits = (this.resonanceHits.get(e.uid) ?? 0) + 1;
      resonant = hits === 3;
      this.resonanceHits.set(e.uid, resonant ? 0 : hits);
      if (resonant) dmg += 1.5;
    }
    if (e.kind === 'dummy') {
      this.damageDummy(e, dmg, ctx);
      if (!e.active) this.resonanceHits.delete(e.uid);
      return;
    }
    if (ctx.source === 'ult' && ctx.castId) this.noteUltHit(ctx.castId, e.uid);

    let mul = e.damageMul > 0 ? e.damageMul : 1;
    if (e.elite === 'armor') mul *= 0.55;
    let raw = dmg * mul;

    // Choir health gates: absorb excess damage during a transition beat.
    let choirGate = false;
    if (e.isBoss && e.bossId === 'choir' && e.bPhase < 4) {
      const th = e.bPhase === 1 ? 0.66 : e.bPhase === 2 ? 0.33 : 0.15;
      const cap = e.maxHp * th;
      if (e.hp - raw <= cap) {
        raw = Math.max(0, e.hp - cap);
        choirGate = true;
      }
    }

    const dealt = Math.min(e.hp, raw);
    if (dealt > 0) {
      e.hp -= dealt;
      this.damageBy[ctx.source] = (this.damageBy[ctx.source] ?? 0) + dealt;
      if (e.kind === 'leech' && e.leechState === 2) {
        e.leechState = 3;
        e.leechTimer = 2.0;
      }
    }
    e.flash = 0.09;
    e.hitPunch = 1;
    const d = Math.hypot(dx, dy) || 1;
    if (!e.isBoss) {
      const kb = e.kind === 'tank' ? 0.6 : 2.5;
      e.x += (dx / d) * kb;
      e.y += (dy / d) * kb;
    }

    if (resonant) {
      this.fx.ring(e.x, e.y, 6, 58, this.stats.accent, 0.22, 0.9);
      this.areaDamage(e.x, e.y, 58, 0.9, { source: 'splash' }, true, undefined, e.uid);
    }

    if (e.hp <= 0.0001) {
      this.killEnemy(e, ctx);
      return;
    }

    if (choirGate && e.isBoss && e.bossId === 'choir' && e.bPhase < 4) {
      const th = e.bPhase === 1 ? 0.66 : e.bPhase === 2 ? 0.33 : 0.15;
      if (e.hp <= e.maxHp * th + 0.001) {
        this.enterChoirPhase(e, e.bPhase + 1);
      }
    }

    if (!isDot) {
      this.audio.hit();
      this.fx.hitSpark(e.x, e.y, e.color, Math.atan2(-dy, -dx));
    }
  }

  private damagePart(p: PartRec, dmg: number, ctx: DamageCtx): void {
    if (!p.active || dmg <= 0) return;
    p.hp -= dmg;
    p.flash = 0.12;
    this.damageBy[ctx.source] = (this.damageBy[ctx.source] ?? 0) + dmg;
    const col = p.type === 'mirror' ? 0x8fe6ff : p.type === 'vent' ? 0xffb14d : 0xffe8a8;
    this.fx.hitSpark(p.x, p.y, col, Math.random() * TAU);
    if (p.hp <= 0.0001) {
      const idx = this.parts.indexOf(p);
      if (idx === -1) return;
      const type = p.type;
      const px = p.x;
      const py = p.y;
      this.releasePartAt(idx);
      this.fx.explosion(px, py, col, 0.7);
      this.audio.explode(0.35);
      this.emitBossEnergy(px, py, type === 'mirror' ? 4 : 3);
      if (type === 'mirror') this.onPrismMirrorBroken(p);
      else if (type === 'vent') this.onCrucibleVentBroken(p);
    } else {
      this.audio.clink();
    }
  }

  private killEnemy(e: EnemyRec, ctx: DamageCtx): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    const ex = e.x;
    const ey = e.y;
    const ecolor = e.color;
    const er = e.r;
    const kind = e.kind;
    const mini = e.mini;
    const score = e.score;
    const shards = e.shards;
    const isBoss = e.isBoss;
    const bossId = e.bossId;
    const wasRequired = e.required;
    const wasTargeted = e.targeted;
    const hpMul = e.hpMul;
    const speedMul = e.speedMul;

    const lastEnemy = this.enemies.pop()!;
    if (idx < this.enemies.length) this.enemies[idx] = lastEnemy;
    this.releaseEnemy(e);

    if (score > 0) {
      const prevMult = this.comboMult;
      this.comboTimer = this.comboWindow();
      this.comboStreak++;
      this.comboMult = 1 + Math.min(9, Math.floor(this.comboStreak / 3));
      this.comboMax = Math.max(this.comboMax, this.comboMult);
      if (!this.classic && this.comboMult > prevMult) {
        this.toast(`CHAIN ×${this.comboMult}`, 'amber', 950);
        this.audio.comboUp(this.comboMult);
        this.fx.ring(this.px, this.py, 14, 62 + this.comboMult * 9, COLORS.amber, 0.32, 0.65);
      }
    }
    this.score += score * this.comboMult;
    this.kills++;
    this.lastKillX = ex;
    this.lastKillY = ey;
    if (this.hiveFocusUid === e.uid) this.hiveFocusUid = 0;
    this.resonanceHits.delete(e.uid);

    const isTank = kind === 'tank';
    const scale = isBoss ? 2.6 : isTank ? 1.5 : kind === 'shooter' ? 1.0 : mini ? 0.62 : 0.85;
    this.fx.explosion(ex, ey, ecolor, scale);
    this.fx.ring(ex, ey, er * 0.5, er * (isBoss ? 6 : 3.4), ecolor, isBoss ? 0.8 : 0.38, isBoss ? 1 : 0.7);
    this.shake = Math.max(this.shake, isBoss ? 28 : isTank ? 5 : 1.5);
    if (isTank) this.hitstop = Math.max(this.hitstop, 0.025);
    this.audio.explode(scale);

    // Shard / repair drops. An ULT cannot charge itself from enemies it kills.
    const spreadSpeed = isBoss ? 320 : 150;
    if (ctx.source !== 'ult' || this.classic) {
      for (let i = 0; i < shards; i++) {
        const a = Math.random() * TAU;
        const sp = rand(spreadSpeed * 0.35, spreadSpeed);
        this.dropPickup(
          'shard',
          ex + rand(-6, 6),
          ey + rand(-6, 6),
          Math.cos(a) * sp,
          Math.sin(a) * sp,
        );
      }
    }
    let healthChance: number;
    if (isBoss) healthChance = 1;
    else if (isTank) healthChance = 0.16;
    else if (kind === 'shooter') healthChance = 0.08;
    else healthChance = 0.015;
    if (this.hp < this.maxHp && this.lootRng.next() < healthChance) {
      this.dropPickup('health', ex, ey, rand(-40, 40), rand(-40, 40));
    }

    if (wasTargeted) {
      this.huntKilled++;
      this.huntTargetAlive = this.enemies.some((o) => o.active && o.targeted && o.kind !== 'echo');
      this.toast(`TARGET ELIMINATED ${this.huntKilled}/${this.huntTargetsTotal}`, 'mint', 1400);
      if (this.huntTargetsTotal > 0 && this.huntKilled < this.huntTargetsTotal) {
        this.emitBossEnergy(ex, ey, 2);
      }
    }

    if (isBoss) {
      this.hitstop = Math.max(this.hitstop, 0.1);
      this.slowTimer = 0.9;
      const bossName = bossId ? BOSSES[bossId].name : 'WARDEN';
      this.toast(`${bossName} DESTROYED`, 'mint', 2000);
      this.flash('nova');
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        this.burstEnemyBullet(this.enemyBullets[i]);
        this.releaseEnemyBulletAt(i);
      }
      this.fx.ring(ex, ey, 40, 620, 0xffd08a, 0.9, 1, 0, 2.5);
      this.fx.ring(ex, ey, 20, 480, ecolor, 0.8, 0.8, 0.1, 2.5);
      this.fx.burst(ex, ey, {
        count: this.fxCount(60),
        speedMin: 150,
        speedMax: 700,
        lifeMin: 0.4,
        lifeMax: 1.0,
        sizeMin: 5,
        sizeMax: 18,
        colors: [0xffffff, ecolor, 0xffd08a],
        drag: 2.4,
        endScale: 0.04,
      });
      if (bossId) this.clearParts(bossId);

      let binaryDone = true;
      if (bossId === 'binary') {
        const remainingTwins = this.enemies.filter((x) => x.active && x.isBoss && x.bossId === 'binary');
        if (remainingTwins.length > 0) {
          binaryDone = false;
          if (this.firstTwinDeathTime === null) this.firstTwinDeathTime = this.activeTime;
          for (const t of remainingTwins) t.aiB = 1;
          this.toast('TWIN DOWN — SURVIVOR ACCELERATES', 'amber', 1500);
        } else if (this.firstTwinDeathTime !== null) {
          this.twinKillGap = this.activeTime - this.firstTwinDeathTime;
        }
      }

      if (binaryDone) this.audio.setBossPhrase(null);
      if (this.snapshot.scenario === 'bossrush' && binaryDone) {
        const split = this.activeTime - this.bossSplitStart;
        this.bossSplits.push(split);
        this.pendingBossRushKill = true;
      }
    } else if (isTank && !mini) {
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * TAU;
        const m = this.spawnEnemy('grunt', {
          x: ex + Math.cos(ang) * 16,
          y: ey + Math.sin(ang) * 16,
          mini: true,
          required: wasRequired,
          hpMul,
          speedMul,
          silentSpawn: true,
        });
        if (m) {
          m.vx = Math.cos(ang) * 190;
          m.vy = Math.sin(ang) * 190;
        }
      }
    }
    void ctx;
  }

  private evalMissionFeat(f: FeatDef): { ok: boolean; note: string } {
    switch (f.type) {
          case 'missHullAtMost': {
            const missing = Math.max(0, this.maxHp - this.hp);
            return { ok: missing <= f.n, note: `Finished missing ${missing} hull (limit ${f.n})` };
          }
          case 'underTime':
            return {
              ok: this.activeTime <= f.seconds,
              note: `Time ${this.activeTime.toFixed(1)} s (limit ${f.seconds} s)`,
            };
          case 'clean':
            return { ok: this.hullLostTotal === 0, note: `Hull lost ${this.hullLostTotal} (repairs do not erase hits)` };
          case 'ultHits':
            return { ok: this.ultMaxHits >= f.n, note: `Best single-cast ULT hits ${this.ultMaxHits} (need ${f.n})` };
          case 'combo':
            return { ok: this.comboMax >= f.n, note: `Best Chain ×${this.comboMax} (need ×${f.n})` };
          case 'cores':
            return { ok: this.coresCollected >= f.n, note: `Cores collected ${this.coresCollected} (need ${f.n})` };
          case 'relayAtLeast': {
            const minRelay = this.relayMin === 99 ? this.relayMax : this.relayMin;
            return { ok: minRelay >= f.n, note: `Lowest relay integrity ${minRelay} (need ≥${f.n})` };
          }
          case 'hitsAtMost':
            return { ok: this.hitsTaken <= f.n, note: `Took ${this.hitsTaken} hits (limit ${f.n})` };
          case 'avoidVents':
            return { ok: this.ventsHit === 0, note: `Vent hits ${this.ventsHit} (need 0)` };
          case 'neverDecoy':
            return { ok: this.decoyHits === 0, note: `Echo decoys hit ${this.decoyHits} (need 0)` };
          case 'bothMirrorsOneCycle':
            return { ok: this.mirrorsBrokenOneCycle, note: 'Mirrors were not both broken in one exposure cycle' };
          case 'twinKillGap':
            return {
              ok: this.twinKillGap !== null && this.twinKillGap <= f.seconds,
              note:
                this.twinKillGap === null
                  ? 'Both twins were not defeated'
                  : `Twin kill gap ${this.twinKillGap.toFixed(1)} s (limit ${f.seconds} s)`,
            };
          case 'destroyVents':
            return { ok: this.ventsDestroyed >= f.n, note: `Vents destroyed ${this.ventsDestroyed} (need ${f.n})` };
        }
  }

  /** Compact run summary for the pause briefing. */
  getRunSummary(): { score: number; kills: number; comboMax: number; activeTime: number; ultsCast: number; hullLost: number } {
    return {
      score: Math.round(this.score),
      kills: this.kills,
      comboMax: this.comboMax,
      activeTime: this.activeTime,
      ultsCast: this.ultsCast,
      hullLost: this.hullLostTotal,
    };
  }

  /** Live mission medal progress for the pause briefing. */
  getMissionFeatProgress(): Array<{ label: string; ok: boolean; lost: boolean; note: string }> {
    const m = this.mission;
    if (!m) return [];
    const one = (f: FeatDef) => {
      const row = this.evalMissionFeat(f);
      let lost = false;
      switch (f.type) {
        case 'underTime':
          lost = this.activeTime > f.seconds;
          break;
        case 'clean':
          lost = this.hullLostTotal > 0;
          break;
        case 'relayAtLeast':
          lost = (this.relayMin === 99 ? this.relayMax : this.relayMin) < f.n;
          break;
        case 'hitsAtMost':
          lost = this.hitsTaken > f.n;
          break;
        case 'avoidVents':
          lost = this.ventsHit > 0;
          break;
        case 'neverDecoy':
          lost = this.decoyHits > 0;
          break;
        case 'twinKillGap':
          lost =
            this.twinKillGap !== null
              ? this.twinKillGap > f.seconds
              : this.firstTwinDeathTime !== null && this.activeTime - this.firstTwinDeathTime > f.seconds;
          break;
      }
      return { ...row, lost };
    };
    const ra = one(m.featA);
    const rb = one(m.featB);
    return [
      { label: featLabel(m.featA), ...ra },
      { label: featLabel(m.featB), ...rb },
    ];
  }

  private finishRun(success: boolean, terminal: TerminalReason, cause: string): void {
    if (this.finalFacts) return;
    if (this.phase === 'ended') return;
    this.finishSuccess = success;
    this.finishTerminal = terminal;
    this.finishCause = cause;
    this.hintText = null;
    this.hintKey = '';
    this.audio.stopMusic();
    if (!success && terminal !== 'quit') this.audio.gameOver();

    if (this.mission) {
      while (this.stageResults.length < this.mission.stages.length) {
        const idx = this.stageResults.length;
        const st = this.mission.stages[idx];
        if (!st) break;
        const isCurrent = idx === this.stageIndex;
        this.stageResults.push({
          label: stageLabel(st),
          done: false,
          detail: isCurrent ? cause || 'Not completed' : 'Not reached',
        });
      }
    }

    let featA = false;
    let featB = false;
    const featNotes: { a?: string; b?: string } = {};
    const mission = this.mission;
    if (mission) {
      const a = this.evalMissionFeat(mission.featA);
      const b = this.evalMissionFeat(mission.featB);
      featA = success && a.ok;
      featB = success && b.ok;
      featNotes.a = a.ok ? undefined : a.note;
      featNotes.b = b.ok ? undefined : b.note;
    }

    const blocks = Math.floor(this.waveCleared / 5);
    if (this.snapshot.mode === 'evolved') {
      this.blocksCleared = Math.max(this.blocksCleared, blocks);
    }
    const provisionalCredits =
      this.snapshot.mode === 'evolved' ? Math.min(PAYOUT.evolvedMax, this.blocksCleared * PAYOUT.evolvedBlock) : 0;

    const stageOut = this.stageResults.map((s) => ({ ...s }));
    const facts: FinalFacts = {
      runId: this.snapshot.runId,
      mode: this.snapshot.mode,
      scenario: this.snapshot.scenario,
      variant: this.snapshot.variant,
      success,
      terminal,
      causeLabel: cause,
      score: Math.round(this.score),
      waveCleared: this.waveCleared,
      waveReached:
        this.snapshot.scenario === 'mission'
          ? Math.max(1, this.stageIndex + 1)
          : Math.max(1, this.waveReached || this.wave),
      kills: this.kills,
      activeTime: this.activeTime,
      comboMax: this.comboMax,
      hullLostTotal: this.hullLostTotal,
      hitsTaken: this.hitsTaken,
      coresCollected: this.coresCollected,
      ultsCast: this.ultsCast,
      ultMaxHits: this.ultMaxHits,
      relayMin: this.relayMin === 99 ? this.relayMax : this.relayMin,
      relayMax: this.relayMax,
      ventsHit: this.ventsHit,
      decoyHits: this.decoyHits,
      mirrorsBrokenOneCycle: this.mirrorsBrokenOneCycle,
      ventsDestroyed: this.ventsDestroyed,
      twinKillGap: this.twinKillGap,
      augments: { ...this.augments },
      shipId: this.snapshot.shipId,
      stageResults: stageOut,
      featA,
      featB,
      featNotes,
      archiveSeen: Array.from(this.archiveSeen),
      missionId: this.snapshot.missionId,
      sector: this.snapshot.sector,
      daily: this.snapshot.daily,
      damageBy: { ...this.damageBy },
      rangeStats: this.computeRangeStats() ?? undefined,
      bossSplits: this.bossSplits.slice(),
      bossRushCleared: this.bossRushCleared || (this.snapshot.scenario === 'bossrush' && success),
      blocksCleared: this.blocksCleared,
      provisionalCredits,
    };
    this.finalFacts = facts;
    this.phase = 'finishing';
    this.finishTimer = terminal === 'quit' ? 0.05 : success ? 0.95 : 1.2;
    this.hud.active = false;
    this.updateHudView();
  }

  private updateHudView(): void {
    const h = this.hud;
    const snap = this.snapshot;
    const mission = this.mission;
    h.classic = this.classic;
    h.active = this.phase === 'active';
    h.score = Math.round(this.score);
    h.hp = Math.max(0, this.hp);
    h.maxHp = this.maxHp;
    h.platingReady = this.snapshot.shipId === 'bastion' && this.platingReady;
    h.platingRatio = clamp(this.platTimer / 15, 0, 1);
    h.combo = this.comboMult;
    h.comboRatio = clamp(this.comboTimer / Math.max(0.01, this.comboWindow()), 0, 1);
    h.nova = clamp(this.charge, 0, NOVA_MAX);
    if (snap.cooldownMode === 'instant') h.dashRatio = 1;
    else h.dashRatio = clamp(1 - this.dashCooldown / Math.max(0.01, this.effDashCd()), 0, 1);

    const effCd = Math.max(0.01, this.effectiveSkillCd());
    h.skillCooldown = Math.max(0, this.skillCooldown);
    h.skillRatio = clamp(1 - this.skillCooldown / effCd, 0, 1);
    const activeCast = this.skillCast;
    h.skillActive = activeCast !== null;
    h.skillActiveRemaining = activeCast ? Math.max(0, activeCast.duration - activeCast.elapsed) : 0;
    h.skillRelease =
      activeCast !== null &&
      activeCast.kind === 'siegeram' &&
      activeCast.phase === 'active' &&
      activeCast.elapsed >= 0.25;
    h.skillReady = this.skillCooldown <= 0 && activeCast === null;
    h.ultimateReady = snap.ultMode === 'infinite' || this.charge >= NOVA_MAX;
    h.coreActive = this.coreTimer > 0;
    h.coreTimer = this.coreTimer;
    h.coreDuration = this.coreTimer > 0 ? this.coreDuration : this.stats.coreDuration;
    h.shipName = SHIPS[snap.shipId].name;
    h.skillName = SHIPS[snap.shipId].skillName;
    h.ultName = SHIPS[snap.shipId].ultName;
    h.coreName = SHIPS[snap.shipId].coreName;
    h.augments = AUGMENT_ORDER.filter((id) => (this.augments[id] ?? 0) > 0).map((id) => ({
      id,
      count: this.augments[id] ?? 0,
    }));
    h.hint = this.hintsEnabled ? this.hintText : null;
    h.hintKey = this.hintKey;
    h.draft = this.phase === 'draft' ? this.draftOptions : null;
    h.gate = this.phase === 'gate' ? this.gate : null;
    h.provisionalCredits =
      snap.mode === 'evolved' ? Math.min(PAYOUT.evolvedMax, Math.floor(this.waveCleared / 5) * PAYOUT.evolvedBlock) : 0;
    h.activeTime = this.activeTime;
    h.kills = this.kills;
    h.bossRush = snap.scenario === 'bossrush';
    h.bossSplits = this.bossSplits.slice();
    h.invulnerable = !snap.hullDamage;

    // Boss bars.
    const bosses: BossBarView[] = [];
    for (const e of this.enemies) {
      if (!e.active || !e.isBoss || !e.bossId) continue;
      const def = BOSSES[e.bossId];
      bosses.push({
        name: def.name,
        hp: Math.max(0, e.hp),
        maxHp: e.maxHp,
        enraged: e.enraged,
        exposed: e.exposed,
        tag: e.bossId === 'binary' ? (e.aiA === 0 ? 'ALPHA' : 'BETA') : undefined,
      });
    }
    h.bosses = bosses;
    h.isDuel = bosses.length > 0;
    h.relayVisible = this.relayVisible;
    h.relayHp = this.relayHp;
    h.relayMax = this.relayMax;
    h.chargeReadyNotified = this.classic ? this.novaReadyNotified : this.chargeReadyNotified;

    // Objective panel.
    h.objectiveTitle = '';
    h.objectiveDetail = '';
    h.objectiveProgress = 0;
    h.objectiveTimer = '';
    h.range = null;
    h.wave = Math.max(1, this.wave);
    h.waveLabel = 'WAVE';

    if (snap.scenario === 'mission' && mission) {
      const st = mission.stages[Math.min(this.stageIndex, mission.stages.length - 1)];
      if (this.stageIndex >= mission.stages.length || this.phase === 'finishing' || this.phase === 'ended') {
        h.objectiveTitle = 'MISSION';
        h.objectiveDetail = mission.name.toUpperCase();
        h.objectiveProgress = 1;
      } else if (this.stagePhase === 'gap') {
        h.objectiveTitle = 'STAGE CLEAR';
        h.objectiveDetail = `Next: ${stageLabel(st)}`;
        h.objectiveProgress = 1;
      } else if (st) {
        switch (st.type) {
          case 'sweep': {
            const total = st.formations.length;
            h.objectiveTitle = 'SWEEP';
            h.objectiveDetail = `Formation ${Math.max(1, Math.min(total, this.formationIndex + (this.formationActive ? 1 : 0)))}/${total}`;
            h.objectiveProgress = clamp((this.formationIndex + (this.formationActive ? 0 : 0)) / Math.max(1, total), 0, 1);
            break;
          }
          case 'hold': {
            h.objectiveTitle = 'HOLD';
            h.objectiveDetail = `Survive ${st.duration} s`;
            h.objectiveProgress = clamp(this.stageTime / Math.max(0.01, st.duration), 0, 1);
            h.objectiveTimer = fmtClock(Math.max(0, st.duration - this.stageTime));
            break;
          }
          case 'link': {
            const total = this.linkNodes.length || st.nodes;
            const done = this.linkNodes.filter((n) => n.done).length;
            const active = this.linkNodes.find((n) => !n.done);
            h.objectiveTitle = 'LINK';
            h.objectiveDetail = `Node ${Math.min(total, done + 1)}/${total} · ${active ? active.progress.toFixed(1) : '0.0'}/${this.linkNodeTime}s`;
            h.objectiveProgress = clamp(
              total > 0 ? (done + (active ? active.progress / this.linkNodeTime : 0)) / total : 0,
              0,
              1,
            );
            break;
          }
          case 'guard': {
            const rMax = this.relayMax || st.relayHp;
            const rHp = this.relayMax ? this.relayHp : st.relayHp;
            h.objectiveTitle = 'GUARD';
            h.objectiveDetail = `Relay ${rHp}/${rMax}`;
            h.objectiveProgress = clamp(this.stageTime / Math.max(0.01, st.duration), 0, 1);
            h.objectiveTimer = fmtClock(Math.max(0, st.duration - this.stageTime));
            break;
          }
          case 'hunt': {
            const total = this.huntTargetsTotal || st.targets.length;
            const limit = this.huntTimeLimit || st.timeLimit;
            h.objectiveTitle = 'HUNT';
            h.objectiveDetail = `Targets ${this.huntKilled}/${total}`;
            h.objectiveProgress = clamp(this.huntKilled / Math.max(1, total), 0, 1);
            h.objectiveTimer = fmtClock(Math.max(0, limit - this.stageTime));
            break;
          }
          case 'duel': {
            h.objectiveTitle = 'DUEL';
            h.objectiveDetail = BOSSES[st.boss].name;
            h.objectiveProgress = 1;
            h.objectiveTimer = fmtClock(this.stageTime);
            break;
          }
        }
      }
      h.wave = this.stageIndex + 1;
      h.waveLabel = 'STAGE';
    } else if (this.classic) {
      h.wave = Math.max(1, this.wave);
    } else if (snap.mode === 'classic') {
      h.wave = Math.max(1, this.wave);
    } else if (snap.scenario === 'daily') {
      h.objectiveTitle = 'DAILY SIGNAL';
      h.objectiveDetail = `Wave ${Math.min(5, Math.max(1, this.wave))}/5`;
      h.objectiveProgress = clamp(this.waveCleared / 5, 0, 1);
      h.wave = Math.min(5, Math.max(1, this.wave));
    } else if (snap.scenario === 'range') {
      h.objectiveTitle = snap.isTestFlight ? 'TEST FLIGHT' : 'TARGET RANGE';
      h.range = this.computeRangeStats();
      h.objectiveDetail = `Hits ${this.rangeHits}` + (h.range ? ` · ${h.range.dps.toFixed(1)} DPS` : '');
      h.objectiveProgress = 0;
      h.wave = 1;
    } else if (snap.scenario === 'bosslab') {
      h.objectiveTitle = 'BOSS LAB';
      h.objectiveDetail = snap.bossLab ? BOSSES[snap.bossLab.boss].name : 'BOSS';
      h.objectiveProgress = 1;
      h.wave = 1;
    } else if (snap.scenario === 'bossrush') {
      h.objectiveTitle = 'BOSS RUSH';
      const total = this.bossList.length;
      const cleared = this.bossSplits.length;
      h.objectiveDetail =
        this.phase === 'gate' && this.gate
          ? `Ready · ${Math.min(total, this.gate.index + 1)}/${total}`
          : `Boss ${Math.min(total, Math.max(1, cleared + 1))}/${total}`;
      h.objectiveProgress = clamp(cleared / Math.max(1, total), 0, 1);
      h.wave = Math.max(1, cleared + (this.phase === 'gate' ? 0 : 1));
    } else if (snap.mode === 'evolved') {
      h.objectiveTitle = 'EVOLVED';
      h.objectiveDetail = `Wave ${Math.max(1, this.wave)}`;
      h.objectiveProgress = 0;
      h.wave = Math.max(1, this.wave);
    } else {
      h.objectiveTitle = snap.freestyle ? 'FREESTYLE' : 'WAVE';
      h.objectiveDetail = this.waveTotal > 0 ? `Wave ${Math.max(1, this.wave)}/${this.waveTotal}` : `Wave ${Math.max(1, this.wave)}`;
      h.objectiveProgress = this.waveTotal > 0 ? clamp(this.waveCleared / this.waveTotal, 0, 1) : 0;
      h.wave = Math.max(1, this.wave);
    }
  }

  private strokeCircle(g: Graphics, x: number, y: number, r: number, color: number, alpha: number, width: number): void {
    g.circle(x, y, r);
    g.stroke({ width, color, alpha });
  }

  private strokeLine(
    g: Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    alpha: number,
    width: number,
  ): void {
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke({ width, color, alpha });
  }

  private strokeDashed(
    g: Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    alpha: number,
    width: number,
    dash = 10,
    gap = 8,
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len;
    const uy = dy / len;
    for (let d = 0; d < len; d += dash + gap) {
      const e = Math.min(len, d + dash);
      g.moveTo(x1 + ux * d, y1 + uy * d);
      g.lineTo(x1 + ux * e, y1 + uy * e);
    }
    g.stroke({ width, color, alpha });
  }

  private drawGateGraphics(): void {
    if (this.phase !== 'gate') return;
    const cx = this.arenaCx();
    const cy = this.arenaCy();
    const t = this.runTime;
    this.strokeCircle(this.warnG, cx, cy, 120, COLORS.cyan, 0.45, 2);
    this.strokeCircle(this.warnG, cx, cy, 154, 0xffffff, 0.22, 1.5);
    this.strokeCircle(this.warnG, cx, cy, 188, COLORS.cyan, 0.16, 1);
    for (let i = 0; i < 6; i++) {
      const a = t * 0.35 + (i / 6) * TAU;
      const r0 = 120;
      const r1 = 142;
      this.strokeLine(
        this.warnG,
        cx + Math.cos(a) * r0,
        cy + Math.sin(a) * r0,
        cx + Math.cos(a) * r1,
        cy + Math.sin(a) * r1,
        COLORS.cyan,
        0.7,
        2,
      );
    }
  }

  private drawJaggedLine(
    g: Graphics,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: number,
    width: number,
    alpha: number,
    segments = 8,
    amp = 8,
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    g.moveTo(x1, y1);
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const wob = (i === 0 ? 0 : Math.sin(i * 12.9898 + this.runTime * 38) * amp) * (0.4 + 0.6 * Math.sin(t * Math.PI));
      g.lineTo(x1 + dx * t + nx * wob, y1 + dy * t + ny * wob);
    }
    g.lineTo(x2, y2);
    g.stroke({ width, color, alpha });
  }

  private drawSkillGraphics(): void {
    const g = this.skillDecoG;
    g.clear();

    for (const v of this.skillVisuals) {
      const a = clamp(v.life / Math.max(0.001, v.maxLife), 0, 1);
      if (v.kind === 'slash') {
        g.moveTo(v.x, v.y);
        g.lineTo(v.x2, v.y2);
        g.stroke({ width: v.width, color: v.color, alpha: a * 0.85 });
        g.moveTo(v.x, v.y);
        g.lineTo(v.x2, v.y2);
        g.stroke({ width: Math.max(1, v.width * 0.35), color: 0xffffff, alpha: a * 0.8 });
      } else if (v.kind === 'diamond') {
        const p = 1 - a;
        const r = Math.max(4, v.width * (0.35 + 0.65 * p));
        g.moveTo(v.x, v.y - r);
        g.lineTo(v.x + r, v.y);
        g.lineTo(v.x, v.y + r);
        g.lineTo(v.x - r, v.y);
        g.closePath();
        g.stroke({ width: 2.4, color: v.color, alpha: a * 0.9 });
        g.circle(v.x, v.y, Math.max(1.5, r * 0.16));
        g.fill({ color: 0xffffff, alpha: a * 0.9 });
      } else if (v.kind === 'arc') {
        this.drawJaggedLine(g, v.x, v.y, v.x2, v.y2, v.color, v.width + 2.4, a * 0.35, 7, 14);
        this.drawJaggedLine(g, v.x, v.y, v.x2, v.y2, 0xffffff, v.width * 0.65, a * 0.95, 7, 10);
        const mx = (v.x + v.x2) / 2;
        const my = (v.y + v.y2) / 2;
        const dx = v.x2 - v.x;
        const dy = v.y2 - v.y;
        const len = Math.hypot(dx, dy) || 1;
        const bx = mx - (dy / len) * 42;
        const by = my + (dx / len) * 42;
        this.drawJaggedLine(g, mx, my, bx, by, v.color, v.width * 0.7, a * 0.7, 4, 8);
      } else if (v.kind === 'triCollapse') {
        const scale = a;
        const verts = this.arcTriangleVertices(v.x, v.y);
        const pts = verts.map(([vx, vy]) => [v.x + (vx - v.x) * scale, v.y + (vy - v.y) * scale] as [number, number]);
        g.moveTo(pts[0][0], pts[0][1]);
        g.lineTo(pts[1][0], pts[1][1]);
        g.lineTo(pts[2][0], pts[2][1]);
        g.closePath();
        g.stroke({ width: v.width + 2, color: v.color, alpha: a * 0.45 });
        g.moveTo(pts[0][0], pts[0][1]);
        g.lineTo(pts[1][0], pts[1][1]);
        g.lineTo(pts[2][0], pts[2][1]);
        g.closePath();
        g.stroke({ width: v.width * 0.55, color: 0xffffff, alpha: a * 0.95 });
      }
    }

    if (this.skillMissTimer > 0) {
      const a = clamp(this.skillMissTimer / 0.24, 0, 1);
      const x = this.skillMissX;
      const y = this.skillMissY;
      g.circle(x, y, 24);
      g.stroke({ width: 1.5, color: COLORS.violet, alpha: a * 0.7 });
      for (const ang of [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2]) {
        g.moveTo(x + Math.cos(ang) * 16, y + Math.sin(ang) * 16);
        g.lineTo(x + Math.cos(ang) * 28, y + Math.sin(ang) * 28);
        g.stroke({ width: 1.5, color: COLORS.violet, alpha: a * 0.7 });
      }
    }

    const cast = this.skillCast;
    if (!cast) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 8);

    if (cast.kind === 'starbreaker') {
      if (cast.phase === 'delay') {
        const R = 40 + clamp(cast.elapsed / 0.15, 0, 1) * 135;
        g.circle(cast.x, cast.y, R);
        g.stroke({ width: 2, color: COLORS.cyan, alpha: 0.55 + pulse * 0.2 });
      }
      for (const sh of this.skillShards) {
        if (!sh.active) continue;
        const c = Math.cos(sh.angle);
        const s = Math.sin(sh.angle);
        const tipX = sh.x + c * 15;
        const tipY = sh.y + s * 15;
        const baseX = sh.x - c * 8;
        const baseY = sh.y - s * 8;
        const px = -s * 5.5;
        const py = c * 5.5;
        g.moveTo(tipX, tipY);
        g.lineTo(baseX + px, baseY + py);
        g.lineTo(baseX - px, baseY - py);
        g.closePath();
        g.fill({ color: COLORS.cyan, alpha: 0.9 });
        g.moveTo(tipX, tipY);
        g.lineTo(baseX, baseY);
        g.stroke({ width: 1.5, color: 0xffffff, alpha: 0.9 });
        g.moveTo(baseX, baseY);
        g.lineTo(baseX - c * 28, baseY - s * 28);
        g.stroke({ width: 2.2, color: COLORS.cyan, alpha: 0.35 });
      }
    } else if (cast.kind === 'flashwire') {
      const tension = clamp(cast.elapsed / cast.duration, 0, 1);
      const color = 0xa8ff3d;
      const alpha = 0.6 + tension * 0.35;
      const amp = 5 + tension * 9;
      this.drawJaggedLine(g, cast.x, cast.y, this.px, this.py, color, 4.5, alpha * 0.35, 10, amp * 1.25);
      this.drawJaggedLine(g, cast.x, cast.y, this.px, this.py, color, 2, alpha * 0.85, 10, amp);
      this.drawJaggedLine(g, cast.x, cast.y, this.px, this.py, 0xffffff, 1, alpha * 0.9, 10, amp * 0.55);
      for (const uid of cast.hitUids) {
        const e = this.enemies.find((v) => v.active && v.uid === uid);
        if (!e) continue;
        const r = e.r + 8 + pulse * 2;
        g.moveTo(e.x, e.y - r);
        g.lineTo(e.x + r * 0.7, e.y);
        g.lineTo(e.x, e.y + r);
        g.lineTo(e.x - r * 0.7, e.y);
        g.closePath();
        g.stroke({ width: 1.8, color, alpha: 0.9 });
      }
      for (const puid of cast.hitParts) {
        const p = this.parts.find((v) => v.active && v.uid === puid);
        if (!p) continue;
        const r = p.r + 8;
        g.moveTo(p.x, p.y - r);
        g.lineTo(p.x + r * 0.7, p.y);
        g.lineTo(p.x, p.y + r);
        g.lineTo(p.x - r * 0.7, p.y);
        g.closePath();
        g.stroke({ width: 1.8, color, alpha: 0.9 });
      }
    } else if (cast.kind === 'siegeram') {
      const fx = Math.cos(this.barrierAngle);
      const fy = Math.sin(this.barrierAngle);
      const sx = -fy;
      const sy = fx;
      if (cast.phase === 'active') {
        const half = (this.barrierHalf * Math.PI) / 180;
        const halfW = 108 * Math.sin(half);
        this.strokeDashed(g, this.px - sx * halfW, this.py - sy * halfW, this.px - sx * halfW + fx * 650, this.py - sy * halfW + fy * 650, 0xffc14d, 0.14, 1.2, 12, 10);
        this.strokeDashed(g, this.px + sx * halfW, this.py + sy * halfW, this.px + sx * halfW + fx * 650, this.py + sy * halfW + fy * 650, 0xffc14d, 0.14, 1.2, 12, 10);
        const a0 = this.barrierAngle - half;
        const a1 = this.barrierAngle + half;
        for (let i = 0; i < 4; i++) {
          const ang = a0 + ((i + 0.5) / 4) * (a1 - a0);
          const px = this.px + Math.cos(ang) * 108;
          const py = this.py + Math.sin(ang) * 108;
          const lit = i < this.siegePlates;
          const r = lit ? 11 : 9;
          g.moveTo(px, py - r);
          g.lineTo(px + r * 0.86, py - r * 0.5);
          g.lineTo(px + r * 0.86, py + r * 0.5);
          g.lineTo(px, py + r);
          g.lineTo(px - r * 0.86, py + r * 0.5);
          g.lineTo(px - r * 0.86, py - r * 0.5);
          g.closePath();
          if (lit) {
            g.fill({ color: 0xffd27a, alpha: 0.9 });
            g.stroke({ width: 1.8, color: 0xffffff, alpha: 0.9 });
          } else {
            g.stroke({ width: 1.8, color: 0xffc14d, alpha: 0.45 });
          }
        }
      } else if (cast.phase === 'releasing') {
        const p = clamp(cast.elapsed / cast.duration, 0, 1);
        const dist = 650 * p;
        const half = cast.value;
        const ox = cast.x;
        const oy = cast.y;
        const wfx = Math.cos(cast.angle);
        const wfy = Math.sin(cast.angle);
        const wsx = -wfy;
        const wsy = wfx;
        const ex = ox + wfx * dist;
        const ey = oy + wfy * dist;
        g.moveTo(ox - wsx * half, oy - wsy * half);
        g.lineTo(ex - wsx * half, ey - wsy * half);
        g.stroke({ width: 3, color: 0xffc14d, alpha: 0.45 });
        g.moveTo(ox + wsx * half, oy + wsy * half);
        g.lineTo(ex + wsx * half, ey + wsy * half);
        g.stroke({ width: 3, color: 0xffc14d, alpha: 0.45 });
        const fw = 8;
        g.moveTo(ex + fw * wfx - wsx * half, ey + fw * wfy - wsy * half);
        g.lineTo(ex - fw * wfx - wsx * half, ey - fw * wfy - wsy * half);
        g.lineTo(ex - fw * wfx + wsx * half, ey - fw * wfy + wsy * half);
        g.lineTo(ex + fw * wfx + wsx * half, ey + fw * wfy + wsy * half);
        g.closePath();
        g.fill({ color: 0xffc14d, alpha: 0.3 });
        g.moveTo(ex + fw * wfx - wsx * half, ey + fw * wfy - wsy * half);
        g.lineTo(ex - fw * wfx - wsx * half, ey - fw * wfy - wsy * half);
        g.lineTo(ex - fw * wfx + wsx * half, ey - fw * wfy + wsy * half);
        g.lineTo(ex + fw * wfx + wsx * half, ey + fw * wfy + wsy * half);
        g.closePath();
        g.stroke({ width: 2.4, color: 0xffffff, alpha: 0.9 });
        for (let i = -1; i <= 1; i++) {
          const cx = ex + wsx * half * i * 0.55;
          const cy = ey + wsy * half * i * 0.55;
          g.circle(cx, cy, 4);
          g.fill({ color: 0xffffff, alpha: 0.7 });
        }
      }
    } else if (cast.kind === 'deathmark') {
      const p = clamp(cast.elapsed / cast.duration, 0, 1);
      const x = cast.lastX;
      const y = cast.lastY;
      const r = 40 - p * 20;
      const c = Math.cos(this.runTime * 1.6);
      const s = Math.sin(this.runTime * 1.6);
      for (let i = 0; i < 4; i++) {
        const a = this.runTime * 1.1 + (i / 4) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = x + ca * r;
        const py = y + sa * r;
        g.moveTo(px, py);
        g.lineTo(x + ca * (r - 11) - sa * 7, y + sa * (r - 11) + ca * 7);
        g.stroke({ width: 2, color: COLORS.violet, alpha: 0.85 });
      }
      g.moveTo(x - r * 0.9, y);
      g.lineTo(x + r * 0.9, y);
      g.moveTo(x, y - r * 0.9);
      g.lineTo(x, y + r * 0.9);
      g.stroke({ width: 1.2, color: COLORS.violet, alpha: 0.4 });
      g.circle(x, y, Math.max(5, 10 - p * 4));
      g.stroke({ width: 1.4, color: 0xffffff, alpha: 0.5 });
      void c;
      void s;
    } else if (cast.kind === 'arcfoundry') {
      const color = COLORS.mint;
      const verts = this.arcTriangleVertices(cast.x, cast.y);
      for (let i = 0; i < 3; i++) {
        const v = verts[i];
        const n = verts[(i + 1) % 3];
        g.moveTo(v[0], v[1]);
        g.lineTo(n[0], n[1]);
        g.stroke({ width: 2, color, alpha: 0.4 });
      }
      for (const v of verts) {
        const r = 10;
        g.moveTo(v[0], v[1] - r);
        g.lineTo(v[0] + r * 0.86, v[1] - r * 0.5);
        g.lineTo(v[0] + r * 0.86, v[1] + r * 0.5);
        g.lineTo(v[0], v[1] + r);
        g.lineTo(v[0] - r * 0.86, v[1] + r * 0.5);
        g.lineTo(v[0] - r * 0.86, v[1] - r * 0.5);
        g.closePath();
        g.fill({ color: color, alpha: 0.25 });
        g.stroke({ width: 2.2, color: 0xffffff, alpha: 0.9 });
        g.circle(v[0], v[1], 3.2);
        g.fill({ color: 0xffffff, alpha: 0.9 });
      }
    } else if (cast.kind === 'binarycrush') {
      const color = 0xff4fd8;
      const p = clamp(cast.elapsed / cast.duration, 0, 1);
      const off = cast.value * (1 - p);
      const cx = cast.x;
      const cy = cast.y;
      const fx = Math.cos(cast.angle);
      const fy = Math.sin(cast.angle);
      const sx = -fy;
      const sy = fx;
      const minX = this.bx0 + 2;
      const minY = this.by0 + 2;
      const maxX = this.bx1 - 2;
      const maxY = this.by1 - 2;
      const drawClipped = (x1: number, y1: number, x2: number, y2: number, col: number, alpha: number, width: number): void => {
        const cl = this.clipSegmentToRect(x1, y1, x2, y2, minX, minY, maxX, maxY);
        if (!cl) return;
        g.moveTo(cl[0], cl[1]);
        g.lineTo(cl[2], cl[3]);
        g.stroke({ width, color: col, alpha });
      };
      drawClipped(cx - fx * 150, cy - fy * 150, cx + fx * 150, cy + fy * 150, color, 0.35, 7);
      drawClipped(cx - fx * 150, cy - fy * 150, cx + fx * 150, cy + fy * 150, 0xffffff, 0.85, 1.8);
      const drawFront = (lateral: number, col: number, alpha: number, width: number): void => {
        const points: Array<[number, number]> = [];
        for (let i = 0; i <= 12; i++) {
          const t = -150 + (i / 12) * 300;
          const bow = 16 * (1 - (t / 150) * (t / 150));
          const lat = Math.sign(lateral) * (Math.abs(lateral) + bow);
          points.push([cx + fx * t + sx * lat, cy + fy * t + sy * lat]);
        }
        for (let i = 0; i < points.length - 1; i++) {
          drawClipped(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], col, alpha, width);
        }
      };
      for (const sgn of [-1, 1]) {
        drawFront(sgn * (off + 26), color, 0.16, 3);
        drawFront(sgn * (off + 12), color, 0.28, 4);
        drawFront(sgn * off, color, 0.9, 6);
        drawFront(sgn * off, 0xffffff, 0.65, 1.6);
      }
    }
  }

  private syncSprites(): void {
    const ship = this.playerSprite;
    const showPlayer = this.playerAlive && this.phase !== 'ended';
    ship.visible = showPlayer;
    if (showPlayer) {
      ship.position.set(this.px, this.py);
      ship.rotation = this.aim + Math.PI / 2;
      ship.scale.set(0.5);
      ship.tint = this.stats.primaryColor;
      const invuln = this.iframes > 0;
      ship.alpha =
        invuln && this.dashTimer <= 0
          ? Math.sin(this.iframes * 42) > -0.35
            ? 1
            : 0.35
          : this.veilTimer > 0
            ? 0.55
            : 1;
    }

    const aura = this.playerAura;
    if (showPlayer && (this.iframes > 0 || this.veilTimer > 0)) {
      aura.visible = true;
      aura.position.set(this.px, this.py);
      const radius = PLAYER_RADIUS + 15 + Math.sin(this.iframes * 18) * 2.5;
      aura.scale.set(radius / 92);
      aura.rotation = this.runTime * 2.2;
      aura.alpha = this.veilTimer > 0 ? 0.32 : 0.5;
      aura.tint = this.stats.primaryColor;
    } else if (showPlayer && !this.classic && this.comboMult >= 2) {
      aura.visible = true;
      aura.position.set(this.px, this.py);
      const radius = PLAYER_RADIUS + 11 + Math.min(20, (this.comboMult - 1) * 3) + Math.sin(this.runTime * 6) * 2;
      aura.scale.set(radius / 92);
      aura.rotation = this.runTime * 1.4;
      aura.alpha = 0.2;
      aura.tint = COLORS.amber;
    } else {
      aura.visible = false;
    }

    const dec = this.decoySprite;
    dec.visible = this.decoy.active && this.phase !== 'ended';
    if (dec.visible) {
      dec.position.set(this.decoy.x, this.decoy.y);
      dec.rotation = this.aim + Math.PI / 2;
      dec.scale.set(0.5);
      dec.tint = 0xa8ff3d;
    }

    const ground = this.groundG;
    const warn = this.warnG;
    ground.clear();
    warn.clear();
    this.drawSkillGraphics();
    const pulse = 0.5 + 0.5 * Math.sin(this.runTime * 8);

    // Link nodes.
    for (let i = 0; i < this.linkNodes.length; i++) {
      const node = this.linkNodes[i];
      const active = !node.done && this.linkNodes.findIndex((n) => !n.done) === i;
      const col = node.done ? COLORS.mint : active ? this.stats.primaryColor : 0x5df2ff;
      const alpha = node.done ? 0.4 : active ? 0.95 : 0.35;
      this.strokeCircle(ground, node.x, node.y, 26, col, alpha, active ? 3 : 2);
      if (active) {
        this.strokeCircle(ground, node.x, node.y, 40, col, 0.25 + pulse * 0.2, 1.5);
        const frac = clamp(node.progress / Math.max(0.01, this.linkNodeTime), 0, 1);
        if (frac > 0) {
          const start = -Math.PI / 2;
          const end = start + TAU * frac;
          ground.moveTo(node.x + Math.cos(start) * 33, node.y + Math.sin(start) * 33);
          ground.arc(node.x, node.y, 33, start, end);
          ground.stroke({ width: 4, color: col, alpha: 0.95 });
        }
      }
    }

    // Relay.
    if (this.relayVisible) {
      const rx = this.relayX;
      const ry = this.relayY;
      this.strokeCircle(ground, rx, ry, 32, COLORS.cyan, 0.8, 3);
      this.strokeCircle(ground, rx, ry, 46, COLORS.cyan, 0.25 + pulse * 0.15, 1.5);
      ground.moveTo(rx, ry - 18);
      ground.lineTo(rx + 16, ry);
      ground.lineTo(rx, ry + 18);
      ground.lineTo(rx - 16, ry);
      ground.closePath();
      ground.stroke({ width: 2, color: COLORS.cyan, alpha: 0.9 });
      const total = Math.max(1, this.relayMax);
      for (let i = 0; i < total; i++) {
        const a = -Math.PI / 2 + (i - (total - 1) / 2) * 0.23;
        const px = rx + Math.cos(a) * 58;
        const py = ry + Math.sin(a) * 58;
        ground.circle(px, py, 4.5);
        if (i < this.relayHp) ground.fill({ color: COLORS.mint, alpha: 0.95 });
        else ground.fill({ color: 0x2a3340, alpha: 0.7 });
      }
    }

    // Ice motion marks.
    for (const ic of this.ice) {
      if (!ic.active) continue;
      const sp = Math.hypot(ic.vx, ic.vy) || 1;
      const ux = ic.vx / sp;
      const uy = ic.vy / sp;
      this.strokeLine(ground, ic.x, ic.y, ic.x + ux * ic.r * 1.05, ic.y + uy * ic.r * 1.05, 0xd8f6ff, 0.55, 2);
    }

    // Core / repair pickup beacon rings.
    for (const p of this.pickups) {
      if (!p.active) continue;
      if (p.kind === 'core') {
        const rr = 34 + Math.sin(this.runTime * 4.5) * 4;
        this.strokeCircle(ground, p.x, p.y, rr, this.stats.primaryColor, 0.55, 2.5);
        const rot = this.runTime * 1.9;
        for (let i = 0; i < 6; i++) {
          const a0 = rot + (i / 6) * TAU;
          const a1 = a0 + 0.42;
          const rOut = rr * 1.28;
          ground.moveTo(p.x + Math.cos(a0) * rOut, p.y + Math.sin(a0) * rOut);
          ground.lineTo(p.x + Math.cos(a1) * rOut, p.y + Math.sin(a1) * rOut);
        }
        ground.stroke({ width: 2, color: 0xffffff, alpha: 0.55 });
      } else if (p.kind === 'health') {
        this.strokeCircle(ground, p.x, p.y, 29 + Math.sin(this.runTime * 5 + 1) * 3, COLORS.mint, 0.38, 1.5);
      }
    }

    // Daily Crosswind drift indicator.
    if (this.snapshot.modifiers.crosswind) {
      const len = Math.hypot(this.windX, this.windY) || 1;
      const ux = this.windX / len;
      const uy = this.windY / len;
      const rows = 4;
      const cols = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = this.bx0 + ((c + 0.5) / cols) * this.boundsW;
          const by = this.by0 + ((r + 0.5) / rows) * this.boundsH;
          const x1 = bx - ux * 42;
          const y1 = by - uy * 42;
          const x2 = bx + ux * 42;
          const y2 = by + uy * 42;
          this.strokeDashed(ground, x1, y1, x2, y2, 0x9ff4ff, 0.25, 1.5, 8, 9);
          this.strokeLine(ground, x2, y2, x2 - ux * 10 - uy * 6, y2 - uy * 10 + ux * 6, 0x9ff4ff, 0.35, 1.5);
        }
      }
    }

    // Hazard warnings (above particles).
    for (const v of this.vents) {
      if (!v.active) continue;
      if (v.state === 1) {
        this.strokeCircle(warn, v.x, v.y, v.r, 0xffb14d, 0.45 + pulse * 0.45, 3);
        this.strokeCircle(warn, v.x, v.y, v.r * 0.55, 0xffb14d, 0.25 + pulse * 0.25, 2);
        warn.circle(v.x, v.y, v.r);
        warn.fill({ color: 0xffb14d, alpha: 0.07 });
      } else if (v.state === 2) {
        warn.circle(v.x, v.y, v.r);
        warn.fill({ color: 0xff6a3d, alpha: 0.22 });
        this.strokeCircle(warn, v.x, v.y, v.r, 0xff6a3d, 0.9, 4);
      }
    }
    for (const pl of this.pulls) {
      if (!pl.active) continue;
      if (pl.state === 1) {
        this.strokeCircle(warn, pl.x, pl.y, pl.r, 0xb48cff, 0.4 + pulse * 0.35, 2);
      } else if (pl.state === 2) {
        this.strokeCircle(warn, pl.x, pl.y, pl.r, 0xb48cff, 0.8, 3);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + Math.PI / 4;
          const ox = pl.x + Math.cos(a) * pl.r * 0.72;
          const oy = pl.y + Math.sin(a) * pl.r * 0.72;
          const ix = pl.x + Math.cos(a) * pl.r * 0.38;
          const iy = pl.y + Math.sin(a) * pl.r * 0.38;
          this.strokeLine(warn, ox, oy, ix, iy, 0xb48cff, 0.7, 2.5);
        }
      }
    }

    // Guard raider paths + marked hunt targets + mirror shields.
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.guardRaider && this.relayVisible) {
        this.strokeDashed(warn, e.x, e.y, this.relayX, this.relayY, 0xff5a5a, 0.5, 2, 10, 8);
      }
      if (e.targeted) {
        const col = COLORS.pink;
        const r = e.r + 12 + pulse * 4;
        this.strokeCircle(warn, e.x, e.y, r, col, 0.65 + pulse * 0.25, 2.5);
        this.strokeCircle(warn, e.x, e.y, r + 8, col, 0.25, 1.5);
      }
      if (e.elite) {
        const col = e.elite === 'armor' ? 0xffe8a8 : 0xffffff;
        this.strokeCircle(warn, e.x, e.y, e.r + 7, col, 0.45 + pulse * 0.25, 2);
        if (e.elite === 'armor') {
          warn.moveTo(e.x - e.r * 0.7, e.y - e.r * 0.7);
          warn.lineTo(e.x + e.r * 0.7, e.y - e.r * 0.7);
          warn.stroke({ width: 2.5, color: col, alpha: 0.8 });
        } else {
          this.strokeLine(warn, e.x - e.r * 0.8, e.y, e.x - e.r * 0.2, e.y, col, 0.8, 2.5);
          this.strokeLine(warn, e.x + e.r * 0.2, e.y, e.x + e.r * 0.8, e.y, col, 0.8, 2.5);
        }
      }
      if (e.kind === 'mirror' && e.aiA !== undefined) {
        const a0 = e.aiA - 0.9;
        const a1 = e.aiA + 0.9;
        const r = e.r + 9;
        warn.moveTo(e.x + Math.cos(a0) * r, e.y + Math.sin(a0) * r);
        warn.arc(e.x, e.y, r, a0, a1);
        warn.stroke({ width: 3.5, color: 0x7fdcff, alpha: 0.85 });
      }
      if (!e.active || !e.isBoss || !e.bossId) continue;
      if (e.bossId === 'prism' && (e.bState === 1 || e.bState === 2)) {
        for (const p of this.prismMirrors()) {
          if (!p.active) continue;
          const seg = this.prismBeamEnds(p, e);
          this.strokeLine(
            warn,
            seg.x1,
            seg.y1,
            seg.x2,
            seg.y2,
            e.bState === 2 ? 0xffffff : 0x8fe6ff,
            e.bState === 2 ? 0.9 : 0.35 + pulse * 0.25,
            e.bState === 2 ? 5 : 2,
          );
        }
      }
      if (e.bossId === 'crucible' && e.bState === 1) {
        this.strokeCircle(warn, e.aiX, e.aiY, 155, 0xffb14d, 0.5 + pulse * 0.4, 3);
        warn.circle(e.aiX, e.aiY, 155);
        warn.fill({ color: 0xffb14d, alpha: 0.08 });
      }
    }

    // Binary tether.
    if (!this.classic && this.tetherState > 0) {
      const twins = this.binaryTwins();
      if (twins.length >= 2) {
        this.strokeLine(
          warn,
          twins[0].x,
          twins[0].y,
          twins[1].x,
          twins[1].y,
          this.tetherState === 1 ? 0xb48cff : 0xff7ae0,
          this.tetherState === 1 ? 0.4 + pulse * 0.3 : 0.9,
          this.tetherState === 1 ? 2 : 6,
        );
      }
    }

    // Tutorial marked dash lane (before it becomes dangerous).
    if (this.tutorial && this.tutorialHintStage === 2 && this.hintKey === 'dash') {
      const cx = this.arenaCx();
      const yTop = this.by0 + 150;
      const yBot = this.by1 - 130;
      this.strokeDashed(ground, cx - 58, yBot, cx - 58, yTop, this.stats.primaryColor, 0.45, 2, 14, 10);
      this.strokeDashed(ground, cx + 58, yBot, cx + 58, yTop, this.stats.primaryColor, 0.45, 2, 14, 10);
      this.strokeLine(ground, cx, yBot - 30, cx - 16, yBot - 8, this.stats.primaryColor, 0.6, 2);
      this.strokeLine(ground, cx, yBot - 30, cx + 16, yBot - 8, this.stats.primaryColor, 0.6, 2);
    }

    // Player safe areas / effects.
    if (this.playerAlive) {
      if (this.barrierTimer > 0) {
        const half = (this.barrierHalf * Math.PI) / 180;
        const a0 = this.barrierAngle - half;
        const a1 = this.barrierAngle + half;
        const r = 108;
        ground.moveTo(this.px + Math.cos(a0) * r, this.py + Math.sin(a0) * r);
        ground.arc(this.px, this.py, r, a0, a1);
        ground.stroke({ width: 4, color: 0xffc14d, alpha: 0.85 });
        ground.moveTo(this.px + Math.cos(a0) * (r - 12), this.py + Math.sin(a0) * (r - 12));
        ground.arc(this.px, this.py, r - 12, a0, a1);
        ground.stroke({ width: 1.5, color: 0xffffff, alpha: 0.45 });
      }
      if (this.domeActive) {
        this.strokeCircle(ground, this.domeX, this.domeY, this.domeRadius, 0xffc14d, 0.75, 3);
        ground.circle(this.domeX, this.domeY, this.domeRadius);
        ground.fill({ color: 0xffc14d, alpha: 0.06 });
      }
      if (this.zeroActive) {
        const ex = this.px + Math.cos(this.zeroAngle) * 1500;
        const ey = this.py + Math.sin(this.zeroAngle) * 1500;
        this.strokeLine(ground, this.px, this.py, ex, ey, this.stats.primaryColor, 0.2, 30);
        this.strokeLine(ground, this.px, this.py, ex, ey, 0xffffff, 0.55, 6);
      }
      if (this.singActive) {
        this.strokeCircle(warn, this.singX, this.singY, this.singRadius, this.stats.primaryColor, 0.8, 3);
        warn.circle(this.singX, this.singY, this.singRadius);
        warn.fill({ color: this.stats.primaryColor, alpha: 0.09 });
      }
      if (this.skyActive) {
        for (const sw of this.skySweeps) {
          const ex = sw.x + Math.cos(sw.angle) * (sw.maxDist + 200);
          const ey = sw.y + Math.sin(sw.angle) * (sw.maxDist + 200);
          this.strokeLine(ground, sw.x, sw.y, ex, ey, 0xa8ff3d, 0.22, 16);
        }
      }
    }

    if (this.phase === 'gate') this.drawGateGraphics();
  }

  private resolveCollisions(_dt: number): void {
    const hitR = HIT_R;
    const alive = this.phase === 'active';
    let pendingDeathFinish: SkillCastState | null = null;

    // Player bullets vs ice, boss parts, enemies.
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi];
      if (!b.active) continue;

      let iceHit = false;
      for (const ic of this.ice) {
        if (!ic.active) continue;
        const dx = b.x - ic.x;
        const dy = b.y - ic.y;
        const rr = ic.r + b.r;
        if (dx * dx + dy * dy <= rr * rr) {
          iceHit = true;
          break;
        }
      }
      if (iceHit) {
        this.fx.hitSpark(b.x, b.y, 0xbfefff, Math.atan2(b.vy, b.vx) + Math.PI);
        this.releaseBulletAt(bi);
        continue;
      }

      let consumed = false;
      // Boss parts.
      for (let pi = this.parts.length - 1; pi >= 0; pi--) {
        const p = this.parts[pi];
        if (!p.active) continue;
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const rr = p.r + b.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        this.fx.hitSpark(b.x, b.y, p.type === 'mirror' ? 0xe8fbff : 0xffb14d, Math.atan2(b.vy, b.vx) + Math.PI);
        const markCast = this.skillCast;
        const markPart =
          b.source === 'primary' &&
          markCast !== null &&
          markCast.kind === 'deathmark' &&
          markCast.targetPart === p &&
          markCast.targetPartUid === p.uid;
        if (markPart && markCast) {
          markCast.lastX = p.x;
          markCast.lastY = p.y;
        }
        this.damagePart(p, b.dmg, { source: b.source, castId: b.castId });
        if (markPart && markCast) pendingDeathFinish = markCast;
        if (b.pierce > 0) {
          b.pierce--;
        } else {
          this.releaseBulletAt(bi);
          consumed = true;
        }
        break;
      }
      if (consumed) continue;

      // Enemies.
      for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
        const e = this.enemies[ei];
        if (!e.active) continue;
        const dx = e.x - b.x;
        const dy = e.y - b.y;
        const rr = e.r + b.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        if (b.hitUids.includes(e.uid)) continue;

        // Mirror enemy directional shield.
        if (e.kind === 'mirror') {
          const blen = Math.hypot(b.x - e.x, b.y - e.y) || 1;
          const dot =
            ((b.x - e.x) / blen) * Math.cos(e.aiA) + ((b.y - e.y) / blen) * Math.sin(e.aiA);
          if (dot > 0.62) {
            this.fx.hitSpark(b.x, b.y, 0x7fdcff, Math.atan2(b.vy, b.vx) + Math.PI);
            this.audio.clink();
            this.releaseBulletAt(bi);
            consumed = true;
            break;
          }
        }

        const eUid = e.uid;
        const isEcho = e.kind === 'echo';
        const ctx: DamageCtx = { source: b.source, castId: b.castId, noResonance: b.bonusShot };
        const ang = Math.atan2(b.vy, b.vx);
        const enemyMarkCast = this.skillCast;
        const markEnemy =
          b.source === 'primary' &&
          enemyMarkCast !== null &&
          enemyMarkCast.kind === 'deathmark' &&
          enemyMarkCast.targetEnemy === e &&
          enemyMarkCast.targetUid === e.uid;
        if (markEnemy && enemyMarkCast) {
          enemyMarkCast.lastX = e.x;
          enemyMarkCast.lastY = e.y;
        }
        this.fx.hitSpark(b.x, b.y, e.color, ang + Math.PI);
        if (b.mark && !isEcho && e.kind !== 'dummy') {
          this.hiveFocusUid = eUid;
          this.hiveFocusTimer = 2;
        }
        this.damageEnemy(e, b.dmg, dx, dy, ctx, false);
        if (markEnemy && enemyMarkCast) pendingDeathFinish = enemyMarkCast;
        if (b.tex === 'orb' && !isEcho) this.orbImpactFx(b);

        if (b.fork && !b.forked && !isEcho) {
          b.forked = true;
          const spd = Math.hypot(b.vx, b.vy);
          for (const off of [-0.36, 0.36]) {
            const nb = this.spawnPBullet({
              x: b.x,
              y: b.y,
              angle: ang + off,
              speed: spd,
              dmg: b.forkDmg,
              r: 5,
              life: b.life,
              color: b.color,
              scaleX: b.scaleX * 0.8,
              scaleY: b.scaleY * 0.8,
              source: 'primary',
            });
            if (nb) nb.hitUids.push(eUid);
          }
        }

        if (b.splashR > 0 && !isEcho) {
          if (b.orbHeavy && !b.bonusShot) {
            for (let i = 0; i < 6; i++) {
              const shard = this.spawnPBullet({
                x: b.x, y: b.y, angle: ang + i * TAU / 6, speed: 730, life: 0.32,
                dmg: 1, r: 4, color: this.stats.accent, scaleX: 0.32, scaleY: 0.48, source: 'splash',
              });
              if (shard) shard.hitUids.push(eUid);
            }
          } else if (b.tex !== 'orb') {
            this.fx.ring(b.x, b.y, 8, b.splashR, b.color, 0.2, 0.85);
            this.fx.explosion(b.x, b.y, b.color, 0.6);
            this.audio.explode(0.22);
          }
          this.areaDamage(b.x, b.y, b.splashR, b.splashDmg, { source: 'splash' }, true, undefined, eUid);
          if (b.chain) {
            let extra: EnemyRec | null = null;
            let bestD = Infinity;
            for (const o of this.enemies) {
              if (!o.active || o.uid === eUid || o.kind === 'echo' || o.kind === 'dummy') continue;
              const d = Math.hypot(o.x - b.x, o.y - b.y);
              if (d > b.splashR && d <= b.splashR + 140 && d < bestD) {
                bestD = d;
                extra = o;
              }
            }
            if (extra) {
              this.damageEnemy(extra, b.splashDmg * 0.7, extra.x - b.x, extra.y - b.y, { source: 'splash' }, true);
            }
          }
        }

        if (isEcho) {
          this.releaseBulletAt(bi);
          consumed = true;
          break;
        }

        if (b.splashR > 0) {
          this.releaseBulletAt(bi);
          consumed = true;
          break;
        }

        if (b.pierce > 0) {
          b.pierce--;
          b.hitUids.push(eUid);
          continue;
        }
        this.releaseBulletAt(bi);
        consumed = true;
        break;
      }
      void consumed;
    }
    if (pendingDeathFinish) this.finishDeathmark(pendingDeathFinish);

    // Enemy bullets vs ice and player.
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      if (!b.active) continue;
      let blocked = false;
      for (const ic of this.ice) {
        if (!ic.active) continue;
        const dx = b.x - ic.x;
        const dy = b.y - ic.y;
        const rr = ic.r + b.r;
        if (dx * dx + dy * dy <= rr * rr) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        this.burstEnemyBullet(b);
        this.releaseEnemyBulletAt(i);
        continue;
      }
      if (!this.playerAlive) continue;
      const dx = b.x - this.px;
      const dy = b.y - this.py;
      const rr = b.r + hitR;
      if (dx * dx + dy * dy > rr * rr) continue;
      const bx = b.x;
      const by = b.y;
      const color = b.color;
      this.releaseEnemyBulletAt(i);
      this.fx.burst(this.px, this.py, {
        count: this.fxCount(5),
        speedMin: 40,
        speedMax: 200,
        lifeMin: 0.12,
        lifeMax: 0.3,
        sizeMin: 3,
        sizeMax: 8,
        colors: [0xffffff, color],
        drag: 3,
      });
      this.hurtPlayer(bx, by, 1, 'Hull destroyed by hostile fire.');
      if (this.phase !== 'active') return;
    }

    if (!this.playerAlive || !alive) return;

    // Enemy contact.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.active || e.kind === 'echo' || e.kind === 'dummy') continue;
      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const rr = e.r + hitR;
      if (dx * dx + dy * dy > rr * rr) continue;
      const hurt = this.hurtPlayer(e.x, e.y, e.contactDmg || 1, 'Hull destroyed by collision.');
      if (!hurt && this.iframes <= 0) {
        // Invulnerable sandbox: nudge the player out so contact doesn't stick.
        const d = Math.hypot(dx, dy) || 1;
        this.px += (dx / d) * 2;
        this.py += (dy / d) * 2;
      }
      if (this.phase !== 'active') return;
    }
  }
}
