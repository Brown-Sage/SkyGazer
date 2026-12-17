import { BOSS_ORDER, BOSSES, SECTORS, type BossId, type SectorId } from '../content/enemies';
import { MISSIONS, MISSION_MAP } from '../content/missions';
import {
  DAILY_MODIFIER_ORDER,
  DAILY_SHIPS,
  RULES_VERSION,
  type DailyModifierId,
} from '../content/progression';
import { SHIPS, type ShipId, type SpecSlot } from '../content/ships';
import type { ProfileService } from '../profile/profile';
import { hashString, Rng } from '../rng';
import type {
  FreestylePlan,
  FreestyleSetup,
  LaunchSnapshot,
  ModeId,
  ResolvedStats,
  Scenario,
  WavePlan,
} from './types';

export interface DailyChallenge {
  date: string;
  dateKey: string;
  modifier: DailyModifierId;
  boss: BossId;
  shipId: ShipId;
  seed: number;
}

export interface FlightRequest {
  mode: ModeId;
  missionId?: string;
  freestyle?: FreestyleSetup;
  shipId?: ShipId;
  testFlight?: { ship: ShipId; paint: string; refit?: [number, number, number]; spec?: SpecSlot };
  /** Retry pin: keeps the same Daily challenge across midnight. */
  dailyPin?: DailyChallenge;
  /** Test hook / deterministic tests. */
  now?: number;
}

export function utcDateKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function makeRunId(now = Date.now()): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `run-${now.toString(36)}-${rnd}`;
}

function clampInt(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(Number.isFinite(v) ? v : lo)));
}

export function resolveStats(opts: {
  shipId: ShipId;
  refit: [number, number, number];
  spec: SpecSlot;
  paintId: string;
  primaryColor: number;
  accent: number;
  trail?: boolean;
}): ResolvedStats {
  const ship = SHIPS[opts.shipId];
  const drive = clampInt(opts.refit[0], 0, 2);
  const systems = clampInt(opts.refit[1], 0, 2);
  const reactor = clampInt(opts.refit[2], 0,2);
  const spec = opts.spec;
  let hull = ship.hull;
  let speed = ship.speed * (1 + 0.04 * drive);
  let dashCd = ship.dashCd;
  const cdr = Math.min(0.35, 0.05 * systems);
  let skillCooldown = ship.skillCooldown;
  if (spec === 'a' && opts.shipId === 'kestrel') {
    dashCd *= 0.8;
    hull -= 1;
  }
  if (spec === 'b' && opts.shipId === 'kestrel') {
    speed *= 0.92;
  }
  const shardCharge = 1 + 0.05 * reactor;
  const fireInterval = ship.fireInterval;
  return {
    shipId: opts.shipId,
    paintId: opts.paintId,
    shipColor: ship.color,
    primaryColor: opts.primaryColor,
    accent: opts.accent,
    trail: opts.trail === true,
    hull: Math.max(1, hull),
    speed,
    dashCd,
    fireInterval,
    skillCooldown,
    shardCharge,
    coreDuration: 8,
    fireRateBonus: 0,
    cooldownReduction: cdr,
    spec,
    refitRanks: { drive, systems, reactor },
  };
}

/** Resolve a ship's stats for UI previews (hangar, briefs). */
export function previewStats(profile: ProfileService, shipId: ShipId, refit?: [number, number, number], spec?: SpecSlot, paintId?: string): ResolvedStats {
  const owned = profile.ownsShip(shipId);
  const st = profile.data.fleet.ships[shipId];
  const ranks: [number, number, number] = refit ?? profile.effectiveRefit(shipId);
  const sp: SpecSlot = spec !== undefined ? spec : owned && profile.specUnlocked(shipId) ? st.spec : null;
  const paint = paintId ?? (owned ? st.paint : 'stock');
  const colors = profile.paintColors(shipId, paint);
  return resolveStats({
    shipId,
    refit: ranks,
    spec: sp,
    paintId: paint,
    primaryColor: colors.primary,
    accent: colors.accent,
    trail: profile.hasMasteryTrail(shipId),
  });
}

// ---------------------------------------------------------------------------
// Daily Signal
// ---------------------------------------------------------------------------

export function dailyChallengeFor(date: string): DailyChallenge {
  const base = hashString(`nv-daily:v${RULES_VERSION}:${date}`);
  const rng = new Rng(base);
  const modifier = DAILY_MODIFIER_ORDER[Math.floor(rng.next() * DAILY_MODIFIER_ORDER.length)];
  const shipId = DAILY_SHIPS[Math.floor(rng.next() * DAILY_SHIPS.length)];
  const boss = BOSS_ORDER[Math.floor(rng.next() * BOSS_ORDER.length)];
  const seed = hashString(`nv-daily-seed:v${RULES_VERSION}:${date}`);
  return { date, dateKey: `${date}:v${RULES_VERSION}`, modifier, boss, shipId, seed };
}

const DAILY_ROSTERS: Array<Array<WavePlan['roster'][number]>> = [
  ['grunt', 'darter'],
  ['grunt', 'darter', 'shooter'],
  ['grunt', 'darter', 'shooter', 'raider'],
  ['grunt', 'darter', 'shooter', 'mirror'],
  ['grunt', 'darter', 'shooter', 'tank', 'leech'],
];

export function dailyWaves(challenge: DailyChallenge): WavePlan[] {
  const rng = new Rng(challenge.seed ^ 0x51a7c3);
  const waves: WavePlan[] = [];
  const budgets = [15, 21, 27, 34];
  for (let i = 0; i < 4; i++) {
    const wave = i + 1;
    const roster = [...DAILY_ROSTERS[Math.min(i, DAILY_ROSTERS.length - 1)]];
    // Deterministic roster shuffle so each date has a slightly different mix.
    const extra = rng.pick(['raider', 'mirror', 'leech', 'echo', 'tank'] as const);
    if (!roster.includes(extra) && wave >= 2) roster.push(extra);
    waves.push({
      wave,
      kind: 'normal',
      budget: budgets[i],
      density: 1,
      speedMul: 1 + i * 0.03,
      hpMul: 1 + i * 0.04,
      roster,
      eliteChance: i >= 2 ? 0.08 * (i - 1) : 0,
      shardMult: 1,
      title: `SIGNAL ${wave}`,
    });
  }
  waves.push({
    wave: 5,
    kind: 'boss',
    boss: challenge.boss,
    budget: 0,
    density: 1,
    speedMul: 1,
    hpMul: 1,
    roster: ['grunt', 'darter'],
    eliteChance: 0,
    shardMult: 1,
    title: 'SIGNAL BOSS',
  });
  return waves;
}

// ---------------------------------------------------------------------------
// Wave helpers (shared with the engine for Evolved / Freestyle)
// ---------------------------------------------------------------------------

export function waveCountForLength(length: FreestyleSetup['length']): number {
  if (length === 'endless') return 0;
  return Number(length) || 1;
}

function normalizeFreestyleSetup(input: FreestyleSetup | undefined, profile: ProfileService): FreestyleSetup {
  const base: FreestyleSetup = input
    ? { ...profile.data.preferences.freestyle, ...input }
    : { ...profile.data.preferences.freestyle };
  const preset = ['range', 'swarm', 'bosslab', 'custom'].includes(base.preset) ? base.preset : 'range';
  const roster = base.roster.filter((k) => k !== 'boss' && k !== 'dummy');
  return {
    ...base,
    preset,
    roster: roster.length ? roster : ['grunt'],
    startingWave: clampInt(base.startingWave, 1, 50),
    density: Math.max(0.5, Math.min(2, Number.isFinite(base.density) ? base.density : 1)),
    enemySpeed: Math.max(0.5, Math.min(1.5, Number.isFinite(base.enemySpeed) ? base.enemySpeed : 1)),
    refit: [clampInt(base.refit[0], 0, 2), clampInt(base.refit[1], 0, 2), clampInt(base.refit[2], 0, 2)],
    bossPhase: base.bossPhase === 2 ? 2 : base.bossPhase === 3 ? 3 : 1,
    seed: (base.seed ?? '').slice(0, 32),
  };
}

// ---------------------------------------------------------------------------
// Planner
// ---------------------------------------------------------------------------

const FREESTYLE_LABEL: Record<FreestyleSetup['preset'], string> = {
  range: 'Target Range',
  swarm: 'Swarm',
  bosslab: 'Boss Lab',
  custom: 'Custom',
};

export function planFlight(req: FlightRequest, profile: ProfileService): LaunchSnapshot {
  const now = req.now ?? Date.now();
  const mode = req.mode;
  const runId = makeRunId(now);
  const baseSeed = (Math.random() * 0xffffffff) >>> 0;

  const makeSnapshot = (partial: Partial<LaunchSnapshot> & { seed: number; shipId: ShipId; stats: ResolvedStats; modeLabel: string; variant: string }): LaunchSnapshot => {
    const seed = partial.seed >>> 0;
    const seedText = seed.toString(16).toUpperCase().padStart(8, '0');
    return {
      runId,
      rulesVersion: RULES_VERSION,
      mode,
      scenario: 'waves' as Scenario,
      seedText,
      encounterSeed: hashString(`enc:${seed}`),
      lootSeed: hashString(`loot:${seed}`),
      draftSeed: hashString(`draft:${seed}`),
      borrowedShip: false,
      eligibility: { credits: false, career: false, records: false, log: false, archive: false },
      sector: 'relay' as SectorId,
      arena: 'fixed',
      hazard: 'none',
      modifiers: { closeOrbit: false, crosswind: false, doubleTime: false },
      augmentDraftEvery: 0,
      startAugments: {},
      startCharge: 0,
      hullDamage: true,
      cooldownMode: 'normal',
      ultMode: 'normal',
      coreDrops: true,
      ...partial,
    } as LaunchSnapshot;
  };

  const makeStats = (shipId: ShipId, refit: [number, number, number], spec: SpecSlot, paintId: string): ResolvedStats => {
    const col = profile.paintColors(shipId, paintId);
    return resolveStats({
      shipId,
      refit,
      spec,
      paintId,
      primaryColor: col.accent,
      accent: col.accent,
      trail: mode !== 'classic' && profile.hasMasteryTrail(shipId),
    });
  };

  // Hangar Test Flight: borrow any previewed ship, paint and loadout; return to Hangar.
  if (req.testFlight) {
    const tf = req.testFlight;
    const shipId = tf.ship;
    const refit: [number, number, number] = tf.refit ? [...tf.refit] as [number, number, number] : [0, 0, 0];
    const stats = makeStats(shipId, refit, tf.spec ?? null, tf.paint);
    return makeSnapshot({
      seed: baseSeed,
      shipId,
      stats,
      mode: 'freestyle',
      modeLabel: `Hangar · Test Flight · ${SHIPS[shipId].name}`,
      variant: `testflight:${shipId}`,
      scenario: 'range',
      borrowedShip: true,
      eligibility: { credits: false, career: false, records: false, log: false, archive: false },
      sector: 'relay',
      hazard: 'none',
      hullDamage: false,
      coreDrops: true,
      cooldownMode: 'normal',
      ultMode: 'normal',
      isTestFlight: true,
      returnTo: 'hangar',
      arena: 'fixed',
    });
  }

  switch (mode) {
    case 'classic': {
      const stats = makeStats('vanguard', [0, 0, 0], null, 'stock');
      return makeSnapshot({
        seed: baseSeed,
        shipId: 'vanguard',
        stats,
        modeLabel: 'Endless · Classic',
        variant: 'Classic',
        scenario: 'waves',
        borrowedShip: true,
        eligibility: { credits: false, career: false, records: true, log: true, archive: true },
        arena: 'screen',
        sector: 'relay',
        hazard: 'none',
        hullDamage: true,
        coreDrops: false,
      });
    }

    case 'evolved': {
      const shipId = req.shipId && profile.ownsShip(req.shipId) ? req.shipId : profile.data.fleet.selectedShip;
      const st = profile.data.fleet.ships[shipId];
      const spec: SpecSlot = profile.specUnlocked(shipId) ? st.spec : null;
      const stats = makeStats(shipId, profile.effectiveRefit(shipId), spec, st.paint);
      return makeSnapshot({
        seed: baseSeed,
        shipId,
        stats,
        modeLabel: `Endless · Evolved · ${SHIPS[shipId].name}`,
        variant: shipId,
        scenario: 'waves',
        eligibility: { credits: true, career: false, records: true, log: true, archive: true },
        sector: 'relay',
        augmentDraftEvery: 3,
      });
    }

    case 'career': {
      const missionId = req.missionId && MISSION_MAP[req.missionId] ? req.missionId : MISSIONS[0].id;
      const mission = MISSION_MAP[missionId];
      const shipId = req.shipId && profile.ownsShip(req.shipId) ? req.shipId : profile.data.fleet.selectedShip;
      const st = profile.data.fleet.ships[shipId];
      const spec: SpecSlot = profile.specUnlocked(shipId) ? st.spec : null;
      const stats = makeStats(shipId, profile.effectiveRefit(shipId), spec, st.paint);
      return makeSnapshot({
        seed: baseSeed,
        shipId,
        stats,
        modeLabel: `Career · ${mission.id} ${mission.name}`,
        variant: missionId,
        scenario: 'mission',
        eligibility: { credits: true, career: true, records: true, log: true, archive: true },
        sector: mission.sector,
        hazard: SECTORS[mission.sector].hazard,
        missionId,
        missionName: mission.name,
        missionBlurb: mission.blurb,
        stages: mission.stages,
        tutorial: mission.tutorial,
        scriptedCores: mission.scriptedCores,
        hullDamage: true,
      });
    }

    case 'freestyle': {
      const setup = normalizeFreestyleSetup(req.freestyle, profile);
      let shipId = setup.ship;
      let scenario: Scenario = 'waves';
      let preset = setup.preset;
      let arena: SectorId = setup.arena;
      let hazard: LaunchSnapshot['hazard'] = SECTORS[arena].hazard;
      let roster = [...setup.roster];
      let density = setup.density;
      let length = setup.length;
      let startingWave = setup.startingWave;
      let hullDamage = setup.hullDamage;
      let coreDrops = setup.coreDrops;
      let seed = hashString(setup.seed || `freestyle-${runId}`) >>> 0;
      let bossLab: LaunchSnapshot['bossLab'];
      let boss = setup.boss;
      let bossPhase = setup.bossPhase;

      if (preset === 'range') {
        scenario = 'range';
        arena = 'relay';
        hazard = 'none';
        hullDamage = false;
        coreDrops = false;
        length = 'endless';
      } else if (preset === 'swarm') {
        roster = ['grunt', 'darter'];
        density = 2;
        if (!setup.seed) seed = hashString(`swarm-${runId}`) >>> 0;
        if (startingWave < 1) startingWave = 1;
      } else if (preset === 'bosslab') {
        scenario = 'bosslab';
        arena = BOSSES[boss].sector;
        hazard = SECTORS[arena].hazard;
        bossLab = { boss, phase: bossPhase };
        length = '1';
        if (!setup.seed) seed = hashString(`bosslab-${runId}`) >>> 0;
      } else {
        if (roster.length === 0) {
          // Defensive fallback; UI disables Fly for an empty roster.
          roster = ['grunt'];
        }
      }
      if (preset !== 'range' && preset !== 'bosslab' && preset !== 'swarm') hazard = SECTORS[arena].hazard;

      const stats = makeStats(shipId, setup.refit, null, 'stock');
      const plan: FreestylePlan = {
        preset,
        arena,
        shipId,
        tempRefit: [...setup.refit] as [number, number, number],
        roster,
        startingWave,
        length,
        density,
        enemySpeed: setup.enemySpeed,
        hullDamage,
        cooldowns: setup.cooldowns,
        ult: setup.ult,
        coreDrops,
        seedText: setup.seed,
        boss,
        bossPhase,
      };
      return makeSnapshot({
        seed,
        shipId,
        stats,
        modeLabel: `Freestyle · ${FREESTYLE_LABEL[preset]}`,
        variant: `${preset}:${shipId}`,
        scenario,
        borrowedShip: true,
        eligibility: { credits: false, career: false, records: false, log: false, archive: false },
        sector: arena,
        hazard,
        freestyle: plan,
        bossLab,
        hullDamage,
        cooldownMode: setup.cooldowns,
        ultMode: setup.ult,
        coreDrops,
      });
    }

    case 'bossrush': {
      const wanted = req.shipId && SHIPS[req.shipId] ? req.shipId : profile.data.fleet.selectedShip;
      // Any ship on loan at stock strength.
      const stats = makeStats(wanted, [0, 0, 0], null, 'stock');
      return makeSnapshot({
        seed: baseSeed,
        shipId: wanted,
        stats,
        modeLabel: `Boss Rush · ${SHIPS[wanted].name}`,
        variant: wanted,
        scenario: 'bossrush',
        borrowedShip: true,
        eligibility: { credits: false, career: false, records: true, log: true, archive: true },
        sector: 'relay',
        hazard: 'none',
        bossRush: { bosses: [...BOSS_ORDER] },
        startCharge: 50,
        hullDamage: true,
      });
    }

    case 'daily': {
      const dateKey = utcDateKey(now);
      const challenge: DailyChallenge = req.dailyPin ?? dailyChallengeFor(dateKey);
      const waves = dailyWaves(challenge);
      const stats = makeStats(challenge.shipId, [0, 0, 0], null, 'stock');
      return makeSnapshot({
        seed: challenge.seed,
        shipId: challenge.shipId,
        stats,
        modeLabel: `Daily Signal · ${challenge.date}`,
        variant: challenge.dateKey,
        scenario: 'daily',
        borrowedShip: true,
        eligibility: { credits: true, career: false, records: true, log: true, archive: true },
        sector: 'relay',
        hazard: 'none',
        daily: { ...challenge },
        waves,
        modifiers: {
          closeOrbit: challenge.modifier === 'close_orbit',
          crosswind: challenge.modifier === 'crosswind',
          doubleTime: challenge.modifier === 'double_time',
        },
        hullDamage: true,
      });
    }
  }
}

/** Extract a replayable request from a snapshot (retry keeps configuration, new runId). */
export function requestFromSnapshot(snap: LaunchSnapshot, original?: FlightRequest): FlightRequest {
  if (snap.mode === 'daily' && snap.daily) {
    const { date, dateKey, modifier, boss, shipId, seed } = snap.daily;
    return { mode: 'daily', dailyPin: { date, dateKey, modifier, boss, shipId, seed } };
  }
  if (snap.mode === 'freestyle' && snap.freestyle) {
    const f = snap.freestyle;
    return {
      mode: 'freestyle',
      freestyle: {
        preset: f.preset,
        arena: f.arena,
        ship: f.shipId,
        refit: [...f.tempRefit] as [number, number, number],
        roster: [...f.roster],
        startingWave: f.startingWave,
        length: f.length,
        density: f.density,
        enemySpeed: f.enemySpeed,
        hullDamage: f.hullDamage,
        cooldowns: f.cooldowns,
        ult: f.ult,
        coreDrops: f.coreDrops,
        seed: f.seedText,
        boss: f.boss,
        bossPhase: f.bossPhase,
      },
    };
  }
  if (snap.mode === 'career') return { mode: 'career', missionId: snap.missionId, shipId: snap.shipId };
  if (snap.mode === 'evolved') return { mode: 'evolved', shipId: snap.shipId };
  if (snap.mode === 'bossrush') return { mode: 'bossrush', shipId: snap.shipId };
  return original ? { ...original } : { mode: 'classic' };
}
