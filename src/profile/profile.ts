import {
  DEFAULT_BINDINGS,
  type ActionId,
  type Bindings,
} from '../content/controls';
import { ARCHIVE, NORMAL_ENEMY_KINDS, PAINTS, PAINT_MAP, SECTORS } from '../content/enemies';
import { SHIP_ORDER } from '../content/ships';
import { SHIP_OFFERS } from '../content/progression';
import type { SectorId } from '../content/enemies';
import { MISSIONS, MISSION_MAP } from '../content/missions';
import { REFIT_COST, SHIPS, type RefitTrack, type ShipId, type SpecSlot } from '../content/ships';
import type { FreestyleSetup, ModeId, RunSummary } from '../run/types';

const PROFILE_KEY = 'nv-profile';
const BACKUP_KEY = 'nv-profile-backup';
const LOCK_KEY = 'nv-profile-lock';
const LEGACY_BEST_KEY = 'nv-best';
const LEGACY_MUTED_KEY = 'nv-muted';
const SCHEMA_VERSION = 2;
export const HISTORY_LIMIT = 20;

export interface SettingsData {
  callsign: string;
  bindings: Bindings;
  muted: boolean;
  musicGain: number;
  sfxGain: number;
  shake: number; // 0..1
  fireMode: 'hold' | 'toggle';
  reduceFlashes: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
  fxDensity: number; // 0.35..1
  tutorialHints: boolean;
  /** Temporary testing override: unlock all hulls, ranks, paints, missions and modes. */
  unlockAll: boolean;
}

export interface ShipState {
  refits: Record<RefitTrack, { owned: number; equipped: number }>;
  spec: SpecSlot;
  paint: string;
  /** Distinct career mission IDs cleared with this ship. */
  masteryClears: string[];
  /** Distinct career boss mission IDs cleared with this ship. */
  masteryBossKills: string[];
}

export interface MissionRecord {
  cleared: boolean;
  featA: boolean;
  featB: boolean;
  bestTime: number | null;
  bestScore: number;
  plays: number;
}

export interface CareerState {
  missions: Record<string, MissionRecord>;
  grantedMilestones: string[];
}

export interface ClassicRecord {
  best: number;
}

export interface EvolvedRecord {
  bestWave: number;
  bestScore: number;
}

export interface BossRushRecord {
  bestTime: number | null;
  clears: number;
}

export interface RecordsState {
  classic: ClassicRecord;
  evolved: Record<string, EvolvedRecord>;
  bossRush: Record<string, BossRushRecord>;
  daily: Record<string, { bestScore: number }>;
  history: RunSummary[];
  archive: string[];
}

export interface Preferences {
  freestyle: FreestyleSetup;
  lastDestination: string;
  /** Freestyle "Reveal boss names" spoiler toggle (shared with Boss Lab). */
  revealBossNames: boolean;
}

export interface ProfileData {
  version: number;
  createdAt: number;
  settings: SettingsData;
  fleet: {
    ownedShips: ShipId[];
    shipChoices: number;
    selectedShip: ShipId;
    ships: Record<ShipId, ShipState>;
  };
  career: CareerState;
  economy: {
    credits: number;
    lastSettlementRunId: string | null;
    lastReceipt: string | null;
    lastExportAt: number | null;
    /** Daily date keys (date:version) that already paid their completion reward. */
    dailyClaims: string[];
  };
  records: RecordsState;
  preferences: Preferences;
}

export const DEFAULT_FREESTYLE: FreestyleSetup = {
  preset: 'range',
  arena: 'relay',
  ship: 'vanguard',
  refit: [0, 0, 0],
  roster: ['grunt', 'darter', 'shooter'],
  startingWave: 1,
  length: 'endless',
  density: 1,
  enemySpeed: 1,
  hullDamage: true,
  cooldowns: 'normal',
  ult: 'normal',
  coreDrops: true,
  seed: '',
  boss: 'warden',
  bossPhase: 1,
};

export function defaultSettings(): SettingsData {
  return {
    callsign: 'PILOT-01',
    bindings: { ...DEFAULT_BINDINGS },
    muted: false,
    musicGain: 0.55,
    sfxGain: 0.9,
    shake: 1,
    fireMode: 'hold',
    reduceFlashes: false,
    reduceMotion: false,
    highContrast: false,
    fxDensity: 1,
    tutorialHints: true,
    unlockAll: false,
  };
}

function freshShipState(): ShipState {
  return {
    refits: {
      drive: { owned: 0, equipped: 0 },
      systems: { owned: 0, equipped: 0 },
      reactor: { owned: 0, equipped: 0 },
    },
    spec: null,
    paint: 'stock',
    masteryClears: [],
    masteryBossKills: [],
  };
}

export function freshProfile(now = Date.now()): ProfileData {
  const ships = {} as Record<ShipId, ShipState>;
  for (const id of SHIP_ORDER) ships[id] = freshShipState();
  const missions: Record<string, MissionRecord> = {};
  for (const m of MISSIONS) {
    missions[m.id] = { cleared: false, featA: false, featB: false, bestTime: null, bestScore: 0, plays: 0 };
  }
  return {
    version: SCHEMA_VERSION,
    createdAt: now,
    settings: defaultSettings(),
    fleet: {
      ownedShips: ['vanguard'],
      shipChoices: 0,
      selectedShip: 'vanguard',
      ships,
    },
    career: { missions, grantedMilestones: [] },
    economy: { credits: 0, lastSettlementRunId: null, lastReceipt: null, lastExportAt: null, dailyClaims: [] },
    records: { classic: { best: 0 }, evolved: {}, bossRush: {}, daily: {}, history: [], archive: [] },
    preferences: {
      freestyle: structuredClone(DEFAULT_FREESTYLE),
      lastDestination: 'home',
      revealBossNames: false,
    },
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, lo = -Infinity, hi = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const str = (v: unknown, fallback: string, maxLen = 64): string =>
  typeof v === 'string' ? v.slice(0, maxLen) : fallback;

function sanitizeBindings(v: unknown): Bindings {
  const out: Bindings = { ...DEFAULT_BINDINGS };
  if (isObj(v)) {
    for (const k of Object.keys(out) as ActionId[]) {
      if (typeof v[k] === 'string' && (v[k] as string).length > 0) out[k] = v[k] as string;
    }
  }
  return out;
}

const SHIP_IDS = new Set<string>(SHIP_ORDER);
const SECTOR_IDS = new Set<string>(Object.keys(SECTORS));
const ARCHIVE_IDS = new Set<string>(ARCHIVE.map((a) => a.id));

function sanitizeFreestyle(v: unknown): FreestyleSetup {
  const d = DEFAULT_FREESTYLE;
  if (!isObj(v)) return structuredClone(d);
  const refit = Array.isArray(v.refit) ? v.refit : d.refit;
  const roster = Array.isArray(v.roster)
    ? (v.roster.filter((r): r is FreestyleSetup['roster'][number] => typeof r === 'string' && NORMAL_ENEMY_KINDS.includes(r as never)) as FreestyleSetup['roster'])
    : d.roster;
  const preset = ['range', 'swarm', 'bosslab', 'custom'].includes(v.preset as string)
    ? (v.preset as FreestyleSetup['preset'])
    : d.preset;
  const length = ['1', '3', '5', '10', 'endless'].includes(v.length as string)
    ? (v.length as FreestyleSetup['length'])
    : d.length;
  return {
    preset,
    arena: SECTOR_IDS.has(v.arena as string) ? (v.arena as SectorId) : d.arena,
    ship: SHIP_IDS.has(v.ship as string) ? (v.ship as ShipId) : d.ship,
    refit: [num(refit[0], 0, 0, 2) | 0, num(refit[1], 0, 0, 2) | 0, num(refit[2], 0, 0, 2) | 0],
    roster: roster.length ? roster : d.roster,
    startingWave: Math.round(num(v.startingWave, 1, 1, 50)),
    length,
    density: num(v.density, 1, 0.5, 2),
    enemySpeed: num(v.enemySpeed, 1, 0.5, 1.5),
    hullDamage: bool(v.hullDamage, true),
    cooldowns: v.cooldowns === 'instant' ? 'instant' : 'normal',
    ult: v.ult === 'infinite' ? 'infinite' : 'normal',
    coreDrops: bool(v.coreDrops, true),
    seed: str(v.seed, '', 32),
    boss: ['warden', 'prism', 'crucible', 'binary', 'choir'].includes(v.boss as string) ? (v.boss as FreestyleSetup['boss']) : d.boss,
    bossPhase: [1, 2, 3].includes(v.bossPhase as number) ? (v.bossPhase as 1 | 2 | 3) : 1,
  };
}

/** Validate + merge persisted data over defaults. Returns null for unreadable/newer schemas. */
export function normalizeProfile(raw: unknown): ProfileData | null {
  if (!isObj(raw)) return null;
  const version = raw.version;
  if (typeof version !== 'number' || version > SCHEMA_VERSION || version < 1) return null;
  const base = freshProfile(num(raw.createdAt, Date.now()));

  if (isObj(raw.settings)) {
    const s = raw.settings;
    base.settings = {
      callsign: str(s.callsign, base.settings.callsign, 16) || base.settings.callsign,
      bindings: sanitizeBindings(s.bindings),
      muted: bool(s.muted, false),
      musicGain: num(s.musicGain, 0.55, 0, 1),
      sfxGain: num(s.sfxGain, 0.9, 0, 1),
      shake: num(s.shake, 1, 0, 1),
      fireMode: s.fireMode === 'toggle' ? 'toggle' : 'hold',
      reduceFlashes: bool(s.reduceFlashes, false),
      reduceMotion: bool(s.reduceMotion, false),
      highContrast: bool(s.highContrast, false),
      fxDensity: num(s.fxDensity, 1, 0.35, 1),
      tutorialHints: bool(s.tutorialHints, true),
      // V1 enabled the testing override by default. Require an explicit opt-in now.
      unlockAll: version >= 2 && bool(s.unlockAll, false),
    };
  }

  if (isObj(raw.fleet)) {
    const f = raw.fleet;
    const owned = Array.isArray(f.ownedShips)
      ? (f.ownedShips.filter((x): x is ShipId => typeof x === 'string' && SHIP_IDS.has(x)) as ShipId[])
      : [];
    if (!owned.includes('vanguard')) owned.unshift('vanguard');
    base.fleet.ownedShips = Array.from(new Set(owned));
    base.fleet.shipChoices = Math.round(num(f.shipChoices, 0, 0, 99));
    base.fleet.selectedShip = SHIP_IDS.has(f.selectedShip as string) && base.fleet.ownedShips.includes(f.selectedShip as ShipId)
      ? (f.selectedShip as ShipId)
      : 'vanguard';
    if (isObj(f.ships)) {
      for (const id of SHIP_ORDER) {
        const src = f.ships[id];
        if (!isObj(src)) continue;
        const st = base.fleet.ships[id];
        if (isObj(src.refits)) {
          for (const track of ['drive', 'systems', 'reactor'] as RefitTrack[]) {
            const r = src.refits[track];
            if (isObj(r)) {
              const ownedRank = Math.round(num(r.owned, 0, 0, 2));
              st.refits[track] = { owned: ownedRank, equipped: Math.round(num(r.equipped, ownedRank, 0, ownedRank)) };
            }
          }
        }
        st.spec = src.spec === 'a' || src.spec === 'b' ? src.spec : null;
        st.paint = typeof src.paint === 'string' && PAINT_MAP[src.paint] ? src.paint : 'stock';
        if (Array.isArray(src.masteryClears)) {
          st.masteryClears = Array.from(new Set(src.masteryClears.filter((x): x is string => typeof x === 'string' && !!MISSION_MAP[x])));
        }
        if (Array.isArray(src.masteryBossKills)) {
          st.masteryBossKills = Array.from(
            new Set(src.masteryBossKills.filter((x): x is string => typeof x === 'string' && !!MISSION_MAP[x] && MISSION_MAP[x].isBoss)),
          );
        }
      }
    }
  }

  if (isObj(raw.career)) {
    const c = raw.career;
    if (isObj(c.missions)) {
      for (const m of MISSIONS) {
        const src = c.missions[m.id];
        if (!isObj(src)) continue;
        const cleared = bool(src.cleared, false);
        base.career.missions[m.id] = {
          cleared,
          featA: cleared && bool(src.featA, false),
          featB: cleared && bool(src.featB, false),
          bestTime: typeof src.bestTime === 'number' && Number.isFinite(src.bestTime) ? src.bestTime : null,
          bestScore: Math.round(num(src.bestScore, 0, 0)),
          plays: Math.round(num(src.plays, 0, 0)),
        };
      }
    }
    if (Array.isArray(c.grantedMilestones)) {
      base.career.grantedMilestones = c.grantedMilestones.filter((x): x is string => typeof x === 'string');
    }
  }

  if (isObj(raw.economy)) {
    const ec = raw.economy;
    base.economy.credits = Math.round(num(ec.credits, 0, 0, 9_999_999));
    base.economy.lastSettlementRunId = typeof ec.lastSettlementRunId === 'string' ? ec.lastSettlementRunId : null;
    base.economy.lastReceipt = typeof ec.lastReceipt === 'string' ? ec.lastReceipt : null;
    base.economy.lastExportAt = typeof ec.lastExportAt === 'number' ? ec.lastExportAt : null;
    if (Array.isArray(ec.dailyClaims)) {
      base.economy.dailyClaims = Array.from(new Set(ec.dailyClaims.filter((x): x is string => typeof x === 'string')));
    }
  }

  if (isObj(raw.records)) {
    const r = raw.records;
    if (isObj(r.classic)) base.records.classic.best = Math.round(num(r.classic.best, 0, 0));
    if (isObj(r.evolved)) {
      for (const id of SHIP_ORDER) {
        const e = r.evolved[id];
        if (isObj(e)) base.records.evolved[id] = { bestWave: Math.round(num(e.bestWave, 0, 0)), bestScore: Math.round(num(e.bestScore, 0, 0)) };
      }
    }
    if (isObj(r.bossRush)) {
      for (const id of SHIP_ORDER) {
        const b = r.bossRush[id];
        if (isObj(b)) {
          base.records.bossRush[id] = {
            bestTime: typeof b.bestTime === 'number' && Number.isFinite(b.bestTime) ? b.bestTime : null,
            clears: Math.round(num(b.clears, 0, 0)),
          };
        }
      }
    }
    if (isObj(r.daily)) {
      for (const [k, v] of Object.entries(r.daily)) {
        if (isObj(v)) base.records.daily[k] = { bestScore: Math.round(num(v.bestScore, 0, 0)) };
      }
    }
    if (Array.isArray(r.history)) {
      base.records.history = r.history
        .filter(isObj)
        .slice(0, HISTORY_LIMIT)
        .map((h) => ({
          id: str(h.id, ''),
          mode: str(h.mode, 'classic') as ModeId,
          variant: str(h.variant, ''),
          label: str(h.label, '', 120),
          shipId: (SHIP_IDS.has(h.shipId as string) ? h.shipId : 'vanguard') as ShipId,
          score: Math.round(num(h.score, 0, 0)),
          timeSec: num(h.timeSec, 0, 0),
          cause: str(h.cause, '', 120),
          outcome: h.outcome === 'success' ? 'success' : 'fail',
          wave: Math.round(num(h.wave, 0, 0)),
          dateISO: str(h.dateISO, ''),
        }));
    }
    if (Array.isArray(r.archive)) {
      base.records.archive = Array.from(
        new Set(r.archive.filter((x): x is string => typeof x === 'string' && ARCHIVE_IDS.has(x))),
      );
    }
  }

  if (isObj(raw.preferences)) {
    base.preferences.freestyle = sanitizeFreestyle(raw.preferences.freestyle);
    base.preferences.lastDestination = str(raw.preferences.lastDestination, 'home', 32);
    base.preferences.revealBossNames = bool(raw.preferences.revealBossNames, false);
  }
  return base;
}

export type ProfileListener = () => void;

export class ProfileService {
  data: ProfileData;
  readOnlyReason: 'locked' | 'preserved' | null = null;
  saveError = false;
  /** Raw unreadable / newer save preserved for export instead of overwriting. */
  preservedRaw: string | null = null;
  storageAvailable = true;

  private lastGoodRaw: string | null = null;
  private listeners: ProfileListener[] = [];
  private readonly tabId: string;
  private lockTimer: number | null = null;

  constructor() {
    this.tabId = Math.random().toString(36).slice(2) + Date.now().toString(36);
    this.data = freshProfile();
    this.load();
  }

  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------

  private load(): void {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(PROFILE_KEY);
    } catch {
      this.storageAvailable = false;
    }

    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        const normalized = normalizeProfile(parsed);
        if (normalized) {
          this.data = normalized;
          if (!normalized.settings.unlockAll) this.clearTestLoadouts();
          this.lastGoodRaw = raw;
          this.acquireLock();
          this.startHeartbeat();
          return;
        }
        // Newer or unreadable: preserve raw, never overwrite.
        this.preservedRaw = raw;
        this.readOnlyReason = 'preserved';
        this.acquireLock();
        this.startHeartbeat();
        return;
      } catch {
        this.preservedRaw = raw;
        this.readOnlyReason = 'preserved';
        this.acquireLock();
        this.startHeartbeat();
        return;
      }
    }

    // First migration: import legacy nv-best / nv-muted into a versioned profile.
    let migrated = false;
    try {
      const legacyBest = Number(localStorage.getItem(LEGACY_BEST_KEY) ?? '0');
      if (Number.isFinite(legacyBest) && legacyBest > 0) {
        this.data.records.classic.best = Math.floor(legacyBest);
        migrated = true;
      }
      if (localStorage.getItem(LEGACY_MUTED_KEY) === '1') {
        this.data.settings.muted = true;
        migrated = true;
      }
    } catch {
      this.storageAvailable = false;
    }
    this.acquireLock();
    this.startHeartbeat();
    if (migrated) this.commit(true);
    else this.commit(true);
  }

  private acquireLock(): boolean {
    try {
      const cur = localStorage.getItem(LOCK_KEY);
      const now = Date.now();
      if (cur) {
        try {
          const parsed = JSON.parse(cur) as { id?: string; ts?: number };
          if (parsed.id && parsed.id !== this.tabId && typeof parsed.ts === 'number' && now - parsed.ts < 4500) {
            if (this.readOnlyReason === null) this.readOnlyReason = 'locked';
            return false;
          }
        } catch {
          /* corrupt lock is stale */
        }
      }
      localStorage.setItem(LOCK_KEY, JSON.stringify({ id: this.tabId, ts: now }));
      if (this.readOnlyReason === 'locked') this.readOnlyReason = null;
      return true;
    } catch {
      this.storageAvailable = false;
      return false;
    }
  }

  private startHeartbeat(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', this.onStorage);
    window.addEventListener('pagehide', this.onPageHide);
    this.lockTimer = window.setInterval(() => {
      if (this.readOnlyReason === 'locked') return;
      try {
        localStorage.setItem(LOCK_KEY, JSON.stringify({ id: this.tabId, ts: Date.now() }));
      } catch {
        /* ignore */
      }
    }, 1500);
  }

  private onStorage = (e: StorageEvent): void => {
    if (e.key === LOCK_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as { id?: string; ts?: number };
        if (parsed.id && parsed.id !== this.tabId && typeof parsed.ts === 'number' && Date.now() - parsed.ts < 4500) {
          if (this.readOnlyReason === null) {
            this.readOnlyReason = 'locked';
            this.notify();
          }
        }
      } catch {
        /* ignore */
      }
    }
  };

  private onPageHide = (): void => {
    try {
      const cur = localStorage.getItem(LOCK_KEY);
      if (cur) {
        const parsed = JSON.parse(cur) as { id?: string };
        if (parsed.id === this.tabId) localStorage.removeItem(LOCK_KEY);
      }
    } catch {
      /* ignore */
    }
  };

  dispose(): void {
    if (this.lockTimer !== null) clearInterval(this.lockTimer);
    window.removeEventListener('storage', this.onStorage);
    window.removeEventListener('pagehide', this.onPageHide);
    this.onPageHide();
  }

  get isReadOnly(): boolean {
    return this.readOnlyReason !== null;
  }

  get saveStatus(): 'saved' | 'readonly' | 'error' {
    if (this.saveError) return 'error';
    if (this.isReadOnly) return 'readonly';
    return 'saved';
  }

  subscribe(fn: ProfileListener): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private notify(): void {
    for (const l of this.listeners) l();
  }

  /** Single profile write per transaction. Returns true when persisted. */
  commit(silent = false): boolean {
    if (this.isReadOnly || !this.storageAvailable) {
      if (!silent) this.notify();
      return false;
    }
    try {
      const text = JSON.stringify(this.data);
      if (this.lastGoodRaw !== null) localStorage.setItem(BACKUP_KEY, this.lastGoodRaw);
      localStorage.setItem(PROFILE_KEY, text);
      this.lastGoodRaw = text;
      this.saveError = false;
      if (!silent) this.notify();
      return true;
    } catch {
      this.saveError = true;
      if (!silent) this.notify();
      return false;
    }
  }

  /** Mutate profile inside a single transaction/commit. */
  transact<T>(fn: (d: ProfileData) => T, silent = false): T {
    const out = fn(this.data);
    this.commit(silent);
    return out;
  }

  private clearTestLoadouts(): void {
    for (const id of SHIP_ORDER) {
      const st = this.data.fleet.ships[id];
      if (st.paint !== 'stock' && !this.isPaintUnlocked(st.paint)) st.paint = 'stock';
      if (st.spec !== null && !this.specUnlocked(id)) st.spec = null;
    }
    if (!this.data.fleet.ownedShips.includes(this.data.fleet.selectedShip)) {
      this.data.fleet.selectedShip = 'vanguard';
    }
  }

  updateSettings(patch: Partial<SettingsData>): void {
    if (this.isReadOnly) return;
    Object.assign(this.data.settings, patch);
    if (patch.unlockAll === false) this.clearTestLoadouts();
    if (patch.muted !== undefined) {
      try {
        localStorage.setItem(LEGACY_MUTED_KEY, patch.muted ? '1' : '0');
      } catch {
        /* ignore */
      }
    }
    this.commit();
  }

  exportProfile(): string {
    if (!this.isReadOnly) {
      this.data.economy.lastExportAt = Date.now();
      this.commit();
    }
    return JSON.stringify({ app: 'neon-vanguard', exportedAt: new Date().toISOString(), profile: this.data }, null, 2);
  }

  exportRawPreserved(): string | null {
    return this.preservedRaw;
  }

  importProfile(json: string): { ok: boolean; error?: string } {
    if (this.readOnlyReason === 'preserved') {
      return { ok: false, error: 'Existing save is newer or unreadable. Reset local data explicitly before importing.' };
    }
    if (this.readOnlyReason === 'locked') {
      return { ok: false, error: 'This tab is read-only because another tab is active.' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch {
      return { ok: false, error: 'Not valid JSON.' };
    }
    const candidate = isObj(parsed) && 'profile' in parsed ? parsed.profile : parsed;
    const normalized = normalizeProfile(candidate);
    if (!normalized) return { ok: false, error: 'Unrecognized or newer profile schema.' };
    this.data = normalized;
    if (!normalized.settings.unlockAll) this.clearTestLoadouts();
    this.saveError = false;
    const ok = this.commit();
    return ok ? { ok: true } : { ok: false, error: 'Storage write failed — progress kept in this session only.' };
  }

  resetProfile(): void {
    if (this.isReadOnly) return;
    this.preservedRaw = null;
    if (this.readOnlyReason === 'preserved') this.readOnlyReason = null;
    this.data = freshProfile();
    this.saveError = false;
    try {
      localStorage.removeItem(LEGACY_BEST_KEY);
    } catch {
      /* ignore */
    }
    this.commit();
  }

  // -------------------------------------------------------------------------
  // Progression queries
  // -------------------------------------------------------------------------

  starsFor(missionId: string): number {
    const r = this.data.career.missions[missionId];
    if (!r || !r.cleared) return 0;
    return 1 + (r.featA ? 1 : 0) + (r.featB ? 1 : 0);
  }

  totalStars(): number {
    let n = 0;
    for (const m of MISSIONS) n += this.starsFor(m.id);
    return n;
  }

  restoredStations(): number {
    let n = 0;
    for (const m of MISSIONS) if (m.isBoss && this.data.career.missions[m.id]?.cleared) n++;
    return n;
  }

  isMissionUnlocked(missionId: string): boolean {
    if (this.data.settings.unlockAll) return true;
    const idx = MISSIONS.findIndex((m) => m.id === missionId);
    if (idx <= 0) return idx === 0;
    const prev = MISSIONS[idx - 1];
    return !!this.data.career.missions[prev.id]?.cleared;
  }

  lockReasonFor(missionId: string): string | null {
    if (this.data.settings.unlockAll) return null;
    const idx = MISSIONS.findIndex((m) => m.id === missionId);
    if (idx <= 0) return null;
    if (this.isMissionUnlocked(missionId)) return null;
    const prev = MISSIONS[idx - 1];
    const stationLocked = MISSIONS[idx].station !== prev.station;
    return stationLocked
      ? `Clear ${prev.id} ${prev.name} to restore ${SECTORS[MISSIONS[idx].sector].stationName}`
      : `Clear ${prev.id} ${prev.name} to unlock`;
  }

  nextIncompleteMission(): string | null {
    for (const m of MISSIONS) {
      if (!this.data.career.missions[m.id]?.cleared) return m.id;
    }
    return null;
  }

  careerComplete(): boolean {
    return !!this.data.career.missions['5-04']?.cleared;
  }

  bossRushUnlocked(): boolean {
    return this.data.settings.unlockAll || this.careerComplete();
  }

  purchasedRanks(ship: ShipId): number {
    if (this.data.settings.unlockAll) return 6;
    const r = this.data.fleet.ships[ship].refits;
    return r.drive.owned + r.systems.owned + r.reactor.owned;
  }

  specUnlocked(ship: ShipId): boolean {
    return this.data.settings.unlockAll || this.purchasedRanks(ship) >= 3;
  }

  /** Mastery trail cosmetic: 3 different Career mission clears in this hull. */
  hasMasteryTrail(ship: ShipId): boolean {
    return this.data.settings.unlockAll || this.data.fleet.ships[ship].masteryClears.length >= 3;
  }

  ownsShip(ship: ShipId): boolean {
    return this.data.settings.unlockAll || this.data.fleet.ownedShips.includes(ship);
  }

  /** Effective equipped refit ranks for planning/previews, honoring the test unlock override. */
  effectiveRefit(ship: ShipId): [number, number, number] {
    if (this.data.settings.unlockAll) return [2, 2, 2];
    const owned = this.data.fleet.ownedShips.includes(ship);
    if (!owned) return [0, 0, 0];
    const r = this.data.fleet.ships[ship].refits;
    return [r.drive.equipped, r.systems.equipped, r.reactor.equipped];
  }

  hasArchive(id: string): boolean {
    return this.data.settings.unlockAll || this.data.records.archive.includes(id);
  }

  isPaintUnlocked(paintId: string): boolean {
    if (this.data.settings.unlockAll) return PAINT_MAP[paintId] !== undefined;
    const p = PAINT_MAP[paintId];
    if (!p) return false;
    switch (p.unlock.type) {
      case 'free':
        return true;
      case 'stars':
        return this.totalStars() >= p.unlock.n;
      case 'bossrush':
        return this.data.career.grantedMilestones.includes('paint:bossrush');
      case 'livery': {
        const st = this.data.fleet.ships[p.unlock.ship as ShipId];
        return !!st && st.masteryBossKills.length >= 3;
      }
    }
  }

  unlockedPaintsFor(ship: ShipId): string[] {
    return PAINTS.filter((p) => (p.scope === 'any' || p.ship === ship) && this.isPaintUnlocked(p.id)).map((p) => p.id);
  }

  paintColors(ship: ShipId, paintId: string): { primary: number; accent: number } {
    const shipDef = SHIPS[ship];
    const p = PAINT_MAP[paintId] ?? PAINT_MAP.stock;
    return {
      primary: p.primary ?? shipDef.color,
      accent: p.accent ?? shipDef.accent,
    };
  }

  // -------------------------------------------------------------------------
  // Mutations (each is one transaction)
  // -------------------------------------------------------------------------

  buyRefit(ship: ShipId, track: RefitTrack): { ok: boolean; reason?: string } {
    if (this.isReadOnly) return { ok: false, reason: 'Read-only session — changes are not saved.' };
    if (!this.ownsShip(ship)) return { ok: false, reason: 'Unlock this hull first.' };
    const cur = this.data.fleet.ships[ship].refits[track];
    if (cur.owned >= 2) return { ok: false, reason: 'Already at maximum rank.' };
    const cost = REFIT_COST[cur.owned];
    if (this.data.economy.credits < cost) return { ok: false, reason: `Need ${cost} Credits.` };
    this.transact((d) => {
      d.economy.credits -= cost;
      const r = d.fleet.ships[ship].refits[track];
      r.owned += 1;
      r.equipped = r.owned;
    });
    return { ok: true };
  }

  equipRefit(ship: ShipId, track: RefitTrack, rank: number): void {
    if (this.isReadOnly) return;
    const r = this.data.fleet.ships[ship].refits[track];
    r.equipped = Math.max(0, Math.min(r.owned, Math.round(rank)));
    this.commit();
  }

  setSpecialization(ship: ShipId, slot: SpecSlot): void {
    if (this.isReadOnly) return;
    if (slot !== null && !this.specUnlocked(ship)) return;
    this.data.fleet.ships[ship].spec = slot;
    this.commit();
  }

  buyShip(ship: ShipId): { ok: boolean; reason?: string } {
    if (this.isReadOnly) return { ok: false, reason: 'Read-only session — changes are not saved.' };
    if (this.ownsShip(ship)) return { ok: false, reason: 'Already owned.' };
    const offer = SHIP_OFFERS.find((o) => o.ship === ship);
    if (!offer) return { ok: false, reason: 'Unknown ship.' };
    if (!this.data.career.missions[offer.mission]?.cleared) {
      return { ok: false, reason: `Clear ${offer.mission} first.` };
    }
    if (this.data.economy.credits < offer.price) return { ok: false, reason: `Need ${offer.price} Credits.` };
    this.transact((d) => {
      d.economy.credits -= offer.price;
      d.fleet.ownedShips.push(ship);
    });
    return { ok: true };
  }

  // Honor choices earned before ship purchases were introduced.
  unlockShipWithChoice(ship: ShipId): { ok: boolean; reason?: string } {
    if (this.isReadOnly) return { ok: false, reason: 'Read-only session — changes are not saved.' };
    if (this.ownsShip(ship)) return { ok: false, reason: 'Already owned.' };
    if (this.data.fleet.shipChoices <= 0) return { ok: false, reason: 'No ship choices available.' };
    if (!SHIP_ORDER.includes(ship)) return { ok: false, reason: 'Unknown ship.' };
    this.transact((d) => {
      d.fleet.shipChoices -= 1;
      d.fleet.ownedShips.push(ship);
    });
    return { ok: true };
  }

  selectShip(ship: ShipId): void {
    if (this.isReadOnly) return;
    if (!this.ownsShip(ship)) return;
    this.data.fleet.selectedShip = ship;
    this.commit();
  }

  equipPaint(ship: ShipId, paintId: string): boolean {
    if (this.isReadOnly) return false;
    if (!this.isPaintUnlocked(paintId)) return false;
    const p = PAINT_MAP[paintId];
    if (!p || (p.scope === 'ship' && p.ship !== ship)) return false;
    this.data.fleet.ships[ship].paint = paintId;
    this.commit();
    return true;
  }

  discoverArchive(ids: string[]): void {
    if (this.isReadOnly) return;
    let changed = false;
    for (const id of ids) {
      if (!ARCHIVE_IDS.has(id)) continue;
      if (!this.data.records.archive.includes(id)) {
        this.data.records.archive.push(id);
        changed = true;
      }
    }
    if (changed) this.commit();
  }

  setFreestyle(setup: FreestyleSetup): void {
    if (this.isReadOnly) return;
    this.data.preferences.freestyle = structuredClone(setup);
    this.commit();
  }

  setLastDestination(dest: string): void {
    if (this.isReadOnly) return;
    if (this.data.preferences.lastDestination === dest) return;
    this.data.preferences.lastDestination = dest;
    this.commit();
  }

  setRevealBossNames(v: boolean): void {
    if (this.isReadOnly) return;
    this.data.preferences.revealBossNames = v;
    this.commit();
  }

  /** Remove an unreadable/newer save and start fresh (explicit reset flow only). */
  discardPreservedAndReset(): void {
    if (this.readOnlyReason === 'locked') return;
    this.preservedRaw = null;
    this.readOnlyReason = null;
    this.data = freshProfile();
    this.saveError = false;
    this.commit();
  }
}
