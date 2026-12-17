import { BOSSES, PAINTS } from '../content/enemies';
import { SHIPS } from '../content/ships';
import { featLabel, MISSIONS, MISSION_MAP, type FeatDef } from '../content/missions';
import { PAYOUT, SHIP_OFFERS } from '../content/progression';
import type { ProfileData, ProfileService } from '../profile/profile';
import type { FinalFacts, GrantLine, LaunchSnapshot, RecordResult, SettledResult } from './types';

function starsOf(d: ProfileData, missionId: string): number {
  const r = d.career.missions[missionId];
  if (!r || !r.cleared) return 0;
  return 1 + (r.featA ? 1 : 0) + (r.featB ? 1 : 0);
}

function totalStarsOf(d: ProfileData): number {
  let n = 0;
  for (const m of MISSIONS) n += starsOf(d, m.id);
  return n;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}

function buildViewBuild(snap: LaunchSnapshot, facts: FinalFacts): SettledResult['viewBuild'] {
  const ship = SHIPS[snap.shipId];
  const s = snap.stats;
  const refit = snap.borrowedShip
    ? snap.mode === 'freestyle'
      ? `Loan refit ${s.refitRanks.drive}/${s.refitRanks.systems}/${s.refitRanks.reactor}`
      : 'Stock (loan)'
    : `Drive ${s.refitRanks.drive} · Systems ${s.refitRanks.systems} · Reactor ${s.refitRanks.reactor}`;
  let spec = 'Stock (no specialization)';
  if (s.spec) spec = `${ship.specs[s.spec === 'a' ? 0 : 1].name} (${ship.specs[s.spec === 'a' ? 0 : 1].benefit}, ${ship.specs[s.spec === 'a' ? 0 : 1].downside})`;
  const augEntries = Object.entries(facts.augments).filter(([, n]) => (n ?? 0) > 0);
  const aug =
    augEntries.length === 0
      ? 'None'
      : augEntries.map(([k, n]) => `${k}${n && n > 1 ? ` ×${n}` : ''}`).join(', ');
  const note =
    snap.mode === 'classic'
      ? 'Classic contract: original Vanguard, no new systems.'
      : snap.borrowedShip
        ? snap.mode === 'bossrush'
          ? 'Borrowed hull at stock strength (no refits, no specialization).'
          : 'Borrowed equipment — never leaves this flight.'
        : s.spec
          ? 'Owned hull with equipped refits and specialization.'
          : 'Owned hull with equipped refits.';
  return {
    shipName: `${ship.name} — ${ship.primaryName} / ${ship.skillName} / ${ship.ultName}`,
    refit,
    spec,
    augments: aug,
    note,
  };
}

function makeResult(
  snap: LaunchSnapshot,
  facts: FinalFacts,
  partial: Partial<SettledResult> & Pick<SettledResult, 'title' | 'reason' | 'subtitle' | 'primaryAction'>,
): SettledResult {
  return {
    runId: facts.runId,
    mode: snap.mode,
    scenario: snap.scenario,
    success: facts.success,
    facts,
    feats: [],
    objectiveLines: facts.stageResults,
    grants: [],
    creditsTotal: 0,
    starsEarned: 0,
    records: [],
    unlocks: [],
    nextMissionId: null,
    nextUnlockText: null,
    viewBuild: buildViewBuild(snap, facts),
    alreadySettled: false,
    ...partial,
  };
}

export function settleFlight(
  factsInput: FinalFacts,
  snap: LaunchSnapshot,
  profile: ProfileService,
  now = Date.now(),
): SettledResult {
  // Idempotency: a run settles at most once. Old results come back read-only.
  if (profile.data.economy.lastSettlementRunId === factsInput.runId && profile.data.economy.lastReceipt) {
    try {
      const prev = JSON.parse(profile.data.economy.lastReceipt) as SettledResult;
      return { ...prev, alreadySettled: true };
    } catch {
      /* fall through to a fresh no-grant result */
    }
  }

  const facts: FinalFacts = { ...factsInput };
  if (snap.mode === 'classic') {
    // Classic keeps old HUD labels and eligibility.
  }

  if (profile.isReadOnly) {
    // Read-only session: compute a preview settlement without mutating anything.
    return computeSettlement(facts, snap, profile.data, false, now, profile);
  }

  // One transaction, one profile write: grants, records, history and receipt together.
  const settled = profile.transact((d) => {
    const result: SettledResult = { ...computeSettlement(facts, snap, d, true, now, profile), alreadySettled: false };
    d.economy.lastSettlementRunId = facts.runId;
    d.economy.lastReceipt = JSON.stringify(result);
    return result;
  });
  // Cross-write the legacy Classic best only after the profile write succeeded.
  if (snap.mode === 'classic' && snap.eligibility.records && !profile.isReadOnly) {
    try {
      localStorage.setItem('nv-best', String(profile.data.records.classic.best));
    } catch {
      /* ignore */
    }
  }
  return settled;
}

function computeSettlement(
  facts: FinalFacts,
  snap: LaunchSnapshot,
  d: ProfileData,
  mutate: boolean,
  _now: number,
  profile: ProfileService,
): SettledResult {
  const grants: GrantLine[] = [];
  const records: RecordResult[] = [];
  const unlocks: string[] = [];
  let credits = 0;
  let stars = 0;
  let nextMissionId: string | null = null;
  let nextUnlockText: string | null = null;
  let title = 'FLIGHT COMPLETE';
  let reason = 'Objective complete.';
  let subtitle = snap.modeLabel;
  let primaryAction: SettledResult['primaryAction'] = 'retry';
  let objectiveLines: Array<{ label: string; done: boolean; detail?: string }> = facts.stageResults.slice();
  let feats: SettledResult['feats'] = [];

  // Archive discoveries apply to every mode (first encounters reveal entries).
  if (snap.eligibility.archive && facts.archiveSeen.length > 0) {
    const fresh = facts.archiveSeen.filter((id) => !d.records.archive.includes(id));
    if (fresh.length > 0) {
      if (mutate) d.records.archive.push(...fresh);
      grants.push({ kind: 'note', label: `Archive updated: ${fresh.length} new ${fresh.length === 1 ? 'entry' : 'entries'}` });
    }
  }

  const canCredit = snap.eligibility.credits;
  const canRecord = snap.eligibility.records;

  switch (snap.mode) {
    // -----------------------------------------------------------------------
    case 'career': {
      const mission = MISSION_MAP[snap.missionId ?? ''];
      if (!mission) break;
      const rec = d.career.missions[mission.id];
      primaryAction = facts.success ? 'next' : 'retry';
      subtitle = `Career · ${mission.id} ${mission.name}`;
      const evalFeat = (f: FeatDef, earned: boolean, note: string | undefined): boolean => {
        const label = featLabel(f);
        const detail = earned ? 'Earned' : facts.success ? note ?? 'Not achieved this run' : 'Not earned';
        feats.push({ label, earned, detail });
        return earned;
      };
      const earnedA = evalFeat(mission.featA, facts.success && facts.featA, facts.featNotes.a);
      const earnedB = evalFeat(mission.featB, facts.success && facts.featB, facts.featNotes.b);
      const starsBefore = totalStarsOf(d);

      const alreadyCleared = rec.cleared;
      if (mutate) rec.plays += 1;

      if (facts.success) {
        title = mission.isBoss ? 'STATION RESTORED' : 'MISSION COMPLETE';
        reason = mission.isBoss ? `${mission.name} cleared — the station is back online.` : `${mission.name} cleared.`;
        if (canCredit) {
          if (!rec.cleared) {
            const amount = mission.isBoss ? PAYOUT.careerBossClear : PAYOUT.careerClear;
            credits += amount;
            grants.push({
              kind: 'credits',
              amount,
              label: mission.isBoss ? 'Boss mission first clear' : 'Mission first clear (includes base star)',
            });
          } else {
            credits += PAYOUT.careerReplayClear;
            grants.push({ kind: 'credits', amount: PAYOUT.careerReplayClear, label: 'Replay clear' });
          }
          if (earnedA && !rec.featA) {
            credits += 30;
            stars += 1;
            grants.push({ kind: 'stars', amount: 1, label: `Medal — ${featLabel(mission.featA)}` });
            grants.push({ kind: 'credits', amount: 30, label: 'New optional star' });
          }
          if (earnedB && !rec.featB) {
            credits += 30;
            stars += 1;
            grants.push({ kind: 'stars', amount: 1, label: `Medal — ${featLabel(mission.featB)}` });
            grants.push({ kind: 'credits', amount: 30, label: 'New optional star' });
          }
          if (!rec.cleared) {
            grants.push({ kind: 'stars', amount: 1, label: 'Mission star' });
            stars += 1;
          }
        }
        if (mutate) {
          rec.cleared = true;
          if (earnedA) rec.featA = true;
          if (earnedB) rec.featB = true;
          if (rec.bestTime === null || facts.activeTime < rec.bestTime) rec.bestTime = facts.activeTime;
          if (facts.score > rec.bestScore) rec.bestScore = facts.score;
        }
        // Mastery (cosmetic, per ship).
        const shipState = d.fleet.ships[facts.shipId];
        if (shipState) {
          const newClear = !shipState.masteryClears.includes(mission.id);
          const newBoss = mission.isBoss && !shipState.masteryBossKills.includes(mission.id);
          if (mutate) {
            if (newClear) shipState.masteryClears.push(mission.id);
            if (newBoss) shipState.masteryBossKills.push(mission.id);
          }
          if (newClear && (mutate ? shipState.masteryClears.length : shipState.masteryClears.length + 1) === 3) {
            grants.push({ kind: 'paint', label: `${SHIPS[facts.shipId].name} engine trail unlocked (3 career clears)` });
          }
          if (newBoss && (mutate ? shipState.masteryBossKills.length : shipState.masteryBossKills.length + 1) === 3) {
            const livery = PAINTS.find((p) => p.unlock.type === 'livery' && p.unlock.ship === facts.shipId);
            if (livery) {
              unlocks.push(livery.id);
              grants.push({ kind: 'paint', label: `${livery.name} livery unlocked for ${SHIPS[facts.shipId].name}` });
            }
          }
        }
        const offer = SHIP_OFFERS.find((o) => o.mission === mission.id);
        const newOffer = offer && !alreadyCleared && !d.fleet.ownedShips.includes(offer.ship);
        if (newOffer) {
          unlocks.push(`ship-offer:${offer.ship}`);
          grants.push({ kind: 'unlock', label: `${SHIPS[offer.ship].name} available in Hangar · ${offer.price} CR` });
        }
        // Station-restored / career completion notes.
        if (mission.isBoss && !d.career.grantedMilestones.includes(`station:${mission.station}`)) {
          if (mutate) d.career.grantedMilestones.push(`station:${mission.station}`);
          grants.push({ kind: 'note', label: `${snap.modeLabel.split('·')[0].trim()} — station ${mission.station} restored` });
        }
        if (mission.id === '5-04' && !d.career.grantedMilestones.includes('career-complete')) {
          if (mutate) d.career.grantedMilestones.push('career-complete');
          grants.push({ kind: 'unlock', label: 'Crown Array online — Career complete. Boss Rush unlocked; postgame medals and Evolved await.' });
          unlocks.push('bossrush');
        }
        // Paint thresholds. starsBefore was captured prior to applying this run.
        const starsAfter = mutate ? totalStarsOf(d) : starsBefore + stars;
        for (const p of PAINTS) {
          if (p.unlock.type === 'stars' && starsBefore < p.unlock.n && starsAfter >= p.unlock.n) {
            unlocks.push(p.id);
            grants.push({ kind: 'paint', label: `${p.name} paint unlocked (${p.unlock.n} stars)` });
          }
        }
        nextMissionId = MISSIONS.find((m) => m.id !== mission.id && m.order > mission.order && !d.career.missions[m.id]?.cleared)?.id ?? null;
        if (mission.id === '5-04') {
          const unearned = totalStarsOf(d) < 60;
          nextUnlockText = unearned
            ? 'Career complete — replay missions for missed medals, Boss Rush and Evolved are open.'
            : 'All 60 stars earned. The constellation is complete — chase records in Boss Rush, Daily Signal and Evolved.';
        } else if (newOffer) {
          nextUnlockText = `Test ${SHIPS[offer.ship].name} free in the Hangar before buying.`;
        } else if (MISSIONS.find((m) => m.id === nextMissionId)) {
          const nm = MISSIONS.find((m) => m.id === nextMissionId)!;
          nextUnlockText = `Next: ${nm.id} ${nm.name}`;
        }
      } else {
        title = 'MISSION FAILED';
        reason = facts.causeLabel || 'The flight was lost.';
        objectiveLines = facts.stageResults.map((s) => (s.done ? s : { ...s, done: false }));
        if (canCredit) grants.push({ kind: 'note', label: 'No Credits on a failed mission — retry is free.' });
        nextUnlockText = canRecord ? 'Your ship, refits and medals are unchanged.' : null;
      }
      break;
    }

    // -----------------------------------------------------------------------
    case 'evolved': {
      primaryAction = 'retry';
      const blocks = Math.max(0, facts.blocksCleared ?? Math.floor(facts.waveCleared / 5));
      const abandoned = facts.terminal === 'quit';
      title = abandoned ? 'FLIGHT ABANDONED' : 'EVOLVED FLIGHT ENDED';
      reason = abandoned
        ? 'You left the flight. Unbanked block rewards were forfeited.'
        : `Hull destroyed on wave ${facts.waveReached} after ${blocks} completed ${blocks === 1 ? 'block' : 'blocks'}.`;
      objectiveLines = [
        { label: 'Wave reached', done: true, detail: `${facts.waveReached}` },
        { label: 'Waves cleared', done: true, detail: `${facts.waveCleared}` },
        { label: 'Five-wave blocks completed', done: true, detail: `${blocks}` },
        { label: 'Active time', done: true, detail: fmtTime(facts.activeTime) },
      ];
      if (canCredit) {
        if (abandoned) {
          if (blocks > 0) {
            grants.push({ kind: 'note', label: `${blocks} × ${PAYOUT.evolvedBlock} = ${Math.min(PAYOUT.evolvedMax, blocks * PAYOUT.evolvedBlock)} Credits forfeited on abandon` });
          }
        } else {
          const payableBlocks = Math.min(PAYOUT.evolvedMax / PAYOUT.evolvedBlock, blocks);
          const amount = Math.min(PAYOUT.evolvedMax, payableBlocks * PAYOUT.evolvedBlock);
          if (amount > 0) {
            credits += amount;
            grants.push({ kind: 'credits', amount, label: `Completed blocks (${payableBlocks} × ${PAYOUT.evolvedBlock})` });
          } else {
            grants.push({ kind: 'note', label: `Clear a full five-wave block to bank ${PAYOUT.evolvedBlock} Credits.` });
          }
          if (blocks * PAYOUT.evolvedBlock > PAYOUT.evolvedMax) {
            grants.push({ kind: 'note', label: `Per-flight cap reached (${PAYOUT.evolvedMax} Credits).` });
          }
        }
      }
      if (canRecord && !abandoned) {
        const prev = d.records.evolved[facts.shipId] ?? { bestWave: 0, bestScore: 0 };
        const newWave = facts.waveReached > prev.bestWave;
        const newScore = facts.score > prev.bestScore;
        if (newWave) {
          records.push({ label: `${SHIPS[facts.shipId].name} best wave`, value: `${facts.waveReached}`, isNewBest: true });
        } else {
          records.push({ label: `${SHIPS[facts.shipId].name} best wave`, value: `${prev.bestWave}`, isNewBest: false });
        }
        if (newScore) {
          records.push({ label: `${SHIPS[facts.shipId].name} best score`, value: `${facts.score}`, isNewBest: true });
        } else {
          records.push({ label: `${SHIPS[facts.shipId].name} best score`, value: `${prev.bestScore}`, isNewBest: false });
        }
        if (mutate) {
          d.records.evolved[facts.shipId] = {
            bestWave: Math.max(prev.bestWave, facts.waveReached),
            bestScore: Math.max(prev.bestScore, facts.score),
          };
        }
      }
      break;
    }

    // -----------------------------------------------------------------------
    case 'classic': {
      primaryAction = 'retry';
      title = facts.terminal === 'quit' ? 'FLIGHT ABANDONED' : 'GAME OVER';
      reason = facts.terminal === 'quit' ? 'Left the grid.' : `Hull destroyed on wave ${facts.waveReached}.`;
      objectiveLines = [];
      if (canRecord && facts.terminal === 'death') {
        const prev = d.records.classic.best;
        const isNewBest = facts.score > prev;
        if (isNewBest && mutate) d.records.classic.best = facts.score;
        records.push({ label: 'Classic best', value: `${Math.max(prev, facts.score)}`, isNewBest });
      }
      break;
    }

    // -----------------------------------------------------------------------
    case 'bossrush': {
      primaryAction = 'retry';
      const names = (snap.bossRush?.bosses ?? []).map((b) => BOSSES[b].name);
      const splits = facts.bossSplits ?? [];
      objectiveLines = names.map((n, i) => ({
        label: `Boss ${i + 1} · ${n}`,
        done: i < splits.length && facts.bossRushCleared === true ? true : i < splits.length && facts.success ? true : false,
        detail: i < splits.length ? fmtTime(splits[i]) : 'Not reached',
      }));
      if (splits.length > 0) {
        objectiveLines.push({ label: 'Active combat time', done: true, detail: fmtTime(facts.activeTime) });
      }
      if (facts.success && facts.bossRushCleared) {
        title = 'GAUNTLET CLEARED';
        reason = `All five bosses defeated in ${fmtTime(facts.activeTime)} of active combat.`;
        if (!d.career.grantedMilestones.includes('paint:bossrush')) {
          if (mutate) d.career.grantedMilestones.push('paint:bossrush');
          unlocks.push('bossrush');
          grants.push({ kind: 'paint', label: 'Gauntlet Crimson paint unlocked — first full clear' });
        } else {
          grants.push({ kind: 'note', label: 'Gauntlet Crimson paint already earned.' });
        }
        if (canRecord) {
          const prev = d.records.bossRush[facts.shipId] ?? { bestTime: null, clears: 0 };
          const isNewBest = prev.bestTime === null || facts.activeTime < prev.bestTime;
          records.push({
            label: `${SHIPS[facts.shipId].name} best clear time`,
            value: fmtTime(isNewBest ? facts.activeTime : prev.bestTime ?? facts.activeTime),
            isNewBest,
          });
          records.push({ label: `${SHIPS[facts.shipId].name} clears`, value: `${prev.clears + 1}`, isNewBest: false });
          if (mutate) {
            d.records.bossRush[facts.shipId] = {
              bestTime: isNewBest ? facts.activeTime : prev.bestTime,
              clears: prev.clears + 1,
            };
          }
        }
        nextUnlockText = 'Borrow a faster hull or chase a faster clear — records are kept per ship.';
      } else {
        const cleared = splits.length;
        title = 'GAUNTLET ENDED';
        reason = `Fell to ${names[Math.min(cleared, names.length - 1)]} after ${cleared} ${cleared === 1 ? 'kill' : 'kills'}.`;
        if (cleared < names.length) {
          nextUnlockText = 'No checkpoint for records — a full clear needs one life.';
        }
      }
      break;
    }

    // -----------------------------------------------------------------------
    case 'daily': {
      primaryAction = 'retry';
      const daily = facts.daily ?? snap.daily;
      const key = daily?.dateKey ?? snap.variant;
      const bossName = daily ? BOSSES[daily.boss].name : 'BOSS';
      objectiveLines = [
        { label: 'Five-wave signal', done: facts.success, detail: facts.success ? 'Cleared' : `Wave ${facts.waveReached} of 5` },
        ...(facts.success ? [] : [{ label: `Boss · ${bossName}`, done: false }]),
        { label: 'Seed / rules', done: true, detail: `${snap.seedText} · v${snap.rulesVersion}` },
        { label: 'Loadout', done: true, detail: `${SHIPS[snap.shipId].name} (loan, stock) · core ${SHIPS[snap.shipId].coreName}` },
      ];
      if (facts.success) {
        title = 'SIGNAL DECODED';
        reason = `Daily Signal ${daily?.date ?? ''} cleared.`;
        if (canCredit) {
          if (!d.economy.dailyClaims.includes(key)) {
            credits += PAYOUT.dailyComplete;
            grants.push({ kind: 'credits', amount: PAYOUT.dailyComplete, label: 'First completion of this date' });
            if (mutate) d.economy.dailyClaims.push(key);
          } else {
            grants.push({ kind: 'note', label: 'Completion reward for this date already claimed.' });
          }
        }
        if (canRecord) {
          const prev = d.records.daily[key]?.bestScore ?? 0;
          const isNewBest = facts.score > prev;
          records.push({ label: 'Daily best score', value: `${Math.max(prev, facts.score)}`, isNewBest });
          if (mutate) d.records.daily[key] = { bestScore: Math.max(prev, facts.score) };
        }
        nextUnlockText = 'A new signal arrives at 00:00 UTC. Unlimited attempts, one completion grant per date.';
      } else {
        title = 'SIGNAL LOST';
        reason = facts.causeLabel || `Fell on wave ${facts.waveReached} of the daily signal.`;
        if (canRecord) {
          const prev = d.records.daily[key]?.bestScore ?? 0;
          // Failed attempts do not set best score; show existing best.
          records.push({ label: 'Daily best score', value: `${prev}`, isNewBest: false });
        }
        nextUnlockText = 'Retry keeps the same date, seed and loadout.';
      }
      break;
    }

    // -----------------------------------------------------------------------
    case 'freestyle': {
      primaryAction = 'retry';
      const f = snap.freestyle;
      title = facts.terminal === 'complete' ? 'FLIGHT COMPLETE' : facts.terminal === 'quit' ? 'FLIGHT ENDED' : facts.terminal === 'death' ? 'FLIGHT ENDED' : 'FLIGHT ENDED';
      reason = 'Sandbox session — stats only. No Credits, unlocks or records.';
      objectiveLines = [];
      if (f?.preset === 'range' && facts.rangeStats) {
        objectiveLines.push({ label: 'Sustained DPS (last 5 s)', done: true, detail: facts.rangeStats.dps.toFixed(1) });
        objectiveLines.push({ label: 'Hits', done: true, detail: `${facts.rangeStats.hits}` });
        objectiveLines.push({ label: 'Time to kill dummy', done: true, detail: facts.rangeStats.ttk !== null ? `${facts.rangeStats.ttk.toFixed(1)} s` : '—' });
      } else {
        objectiveLines.push({ label: 'Score', done: true, detail: `${facts.score}` });
        objectiveLines.push({ label: 'Wave reached', done: true, detail: `${facts.waveReached}` });
        objectiveLines.push({ label: 'Kills', done: true, detail: `${facts.kills}` });
        objectiveLines.push({ label: 'Active time', done: true, detail: fmtTime(facts.activeTime) });
      }
      grants.push({ kind: 'note', label: 'Borrowed ship and refits stayed in the sandbox.' });
      break;
    }
  }

  // Normalize feat list for non-career modes.
  if (snap.mode !== 'career') feats = [];

  // Commit the flight's credit payout to the profile once per settlement.
  if (mutate && credits > 0) {
    d.economy.credits += Math.round(credits);
  }

  // History summary for eligible modes.
  if (snap.eligibility.log) {
    const outcome: 'success' | 'fail' = facts.success ? 'success' : 'fail';
    if (mutate) {
      d.records.history.unshift({
        id: facts.runId,
        mode: snap.mode,
        variant: snap.variant,
        label: snap.modeLabel,
        shipId: snap.shipId,
        score: facts.score,
        timeSec: Math.round(facts.activeTime * 10) / 10,
        cause: facts.success ? 'Objective complete' : facts.causeLabel,
        outcome,
        wave: facts.waveReached,
        dateISO: new Date(_now).toISOString(),
      });
      if (d.records.history.length > 20) d.records.history.length = 20;
    }
  }

  return makeResult(snap, facts, {
    title,
    reason,
    subtitle,
    success: facts.success,
    primaryAction,
    feats,
    objectiveLines,
    grants,
    creditsTotal: credits,
    starsEarned: stars,
    records,
    unlocks,
    nextMissionId,
    nextUnlockText,
    viewBuild: buildViewBuild(snap, facts),
  });
}

/** Recompute a previously settled result from its stored receipt (read-only). */
export function readReceipt(profile: ProfileService): string | null {
  return profile.data.economy.lastReceipt;
}
