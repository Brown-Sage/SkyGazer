import type { App } from '../App';
import { btn, ce, fmt, fmtTime, portrait } from '../dom';
import { SHIPS } from '../../content/ships';
import { AUGMENTS, AUGMENT_ORDER, SHIP_OFFERS } from '../../content/progression';
import type { LaunchSnapshot, SettledResult } from '../../run/types';
import './results.css';

let lastRevealedRun: string | undefined;

function countScore(value: HTMLElement, score: number): void {
  const start = performance.now();
  const format = new Intl.NumberFormat('en-US');
  let shown = 0;
  value.textContent = '0';
  const tick = (time: number): void => {
    if (!value.isConnected) return;
    const t = Math.min(1, Math.max(0, time - start) / 850);
    const current = Math.round(score * (1 - (1 - t) ** 3));
    if (shown !== current) {
      shown = current;
      value.textContent = format.format(current);
    }
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function rewardStrip(app: App, result: SettledResult, reveal: boolean): HTMLElement {
  const profile = app.profile;
  const { economy, career, fleet } = profile.data;
  const rewards = ce('section', 'result-rewards panel-lite');
  const total = (label: string, gain: number, balance: string): void => {
    const item = ce('div', 'reward-total');
    item.append(ce('span', 'result-label', label), ce('b', '', `+${fmt(gain)}`), ce('span', '', balance));
    rewards.append(item);
  };
  total('Credits', result.creditsTotal, `${fmt(economy.credits)} CR balance`);
  if (result.mode === 'career') total('Stars', result.starsEarned, `${profile.totalStars()} total`);

  const offer = SHIP_OFFERS.find((o) => !profile.ownsShip(o.ship));
  if (!offer) {
    rewards.append(ce('b', 'fleet-complete', app.setting().unlockAll ? 'All ships available' : 'Fleet complete'));
    return rewards;
  }

  const ship = SHIPS[offer.ship];
  const cleared = career.missions[offer.mission].cleared;
  const remaining = offer.price - economy.credits;
  const ready = cleared && remaining <= 0;
  const target = btn('', 'result-offer', () => {
    app.screenState.hangarShip = ship.id;
    app.screenState.hangarTab = 'fleet';
    app.go('hangar', { returnTo: 'results' });
  }, { focusKey: 'result-offer' });
  const info = ce('span', 'offer-info');
  const heading = ce('span', 'offer-heading');
  heading.append(ce('span', 'result-label', 'Next ship'), ce('b', '', ship.name), ce('strong', '', `${offer.price} CR`));
  const track = ce('span', 'offer-track');
  const fill = ce('span');
  const covered = Math.min(offer.price, economy.credits);
  fill.style.width = `${covered / offer.price * 100}%`;
  if (reveal && result.creditsTotal > 0 && !profile.isReadOnly) {
    const before = economy.credits - result.creditsTotal;
    if (before < covered) {
      fill.style.setProperty('--before', String(before / covered));
      fill.classList.add('credit-gain');
    }
  }
  track.append(fill);
  const gate = cleared ? `${offer.mission} cleared` : `Clear ${offer.mission}`;
  const cost = remaining > 0 ? `${fmt(remaining)} CR to go` : 'Price covered';
  const available = !profile.isReadOnly && (ready || fleet.shipChoices > 0);
  const hint = available ? (fleet.shipChoices ? 'Use a banked ship choice' : 'Ready to buy') : `${gate} · ${cost}`;
  info.append(heading, track, ce('span', available ? 'offer-ready' : '', hint));
  target.append(portrait(app.textures.ships[ship.id], ship.color, 88), info, ce('span', 'offer-link', 'View in Hangar →'));
  rewards.append(target);
  return rewards;
}

function actionsFor(app: App, snap: LaunchSnapshot, result: SettledResult): HTMLElement {
  const actions = ce('div', 'result-actions');
  const primary = (label: string, launch: () => void): void => {
    actions.append(btn(label, 'primary-btn', launch, { autofocus: true, focusKey: 'result-primary' }));
  };
  const retry = (): void => {
    if (app.lastRetryRequest) app.startFlight(app.lastRetryRequest);
  };
  const next = result.nextMissionId;
  if (snap.isTestFlight) {
    primary('RETURN TO HANGAR', () => app.openScreenFresh('hangar', { returnTo: 'home' }));
  } else if (snap.mode === 'freestyle') {
    primary('ADJUST RULES', () => app.go('freestyle'));
    actions.append(btn('RETRY', 'ghost-btn', retry, { focusKey: 'result-retry' }));
  } else if (result.primaryAction === 'next' && next) {
    primary('NEXT MISSION', () => app.startFlight({ mode: 'career', missionId: next, shipId: app.profile.data.fleet.selectedShip }));
    actions.append(btn('REPLAY MISSION', 'ghost-btn', retry, { focusKey: 'result-retry' }));
  } else {
    primary(snap.mode === 'career' && result.success ? 'REPLAY MISSION' : 'RETRY', retry);
  }

  if (snap.mode === 'career' && result.success) {
    actions.append(btn('REFIT', 'ghost-btn', () => {
      app.screenState.hangarShip = snap.shipId;
      app.screenState.hangarTab = 'refit';
      app.go('hangar', { returnTo: 'results' });
    }, { focusKey: 'result-refit' }));
  }
  if (!snap.isTestFlight) {
    actions.append(btn('HANGAR', 'ghost-btn', () => {
      app.screenState.hangarTab = 'fleet';
      app.go('hangar', { returnTo: 'results' });
    }, { focusKey: 'result-hangar' }));
  }
  actions.append(btn('HOME', 'ghost-btn', () => app.home(), { focusKey: 'result-home' }));
  return actions;
}

function buildDetails(result: SettledResult): HTMLElement {
  const build = ce('details', 'result-build panel-lite');
  const summary = ce('summary', 'result-label', 'Flight build');
  summary.tabIndex = 0;
  summary.dataset.focusKey = 'result-view-build';
  const body = ce('div', 'build-body');
  const add = (key: string, value: string): void => {
    const row = ce('div', 'grant-row');
    row.append(ce('span', 'grant-kind', key), ce('span', '', value));
    body.append(row);
  };
  const vb = result.viewBuild;
  add('Ship', vb.shipName);
  add('Refit', vb.refit);
  add('Spec', vb.spec);
  const augments: string[] = [];
  for (const id of AUGMENT_ORDER) {
    const n = result.facts.augments[id];
    if (n) augments.push(`${AUGMENTS[id].name}${n > 1 ? ` ×${n}` : ''}`);
  }
  add('Augments', augments.join(', ') || 'None');
  add('Loadout', result.mode === 'classic' ? 'Original Vanguard, no upgrades.' : vb.note);
  build.append(summary, body);
  return build;
}

export function renderResults(app: App, root: HTMLElement): void {
  const result = app.lastResult;
  const snap = app.lastSnapshot;
  const wrap = ce('div', 'screen-wrap results-wrap');
  if (!result || !snap) {
    wrap.append(ce('h1', 'screen-title', 'NO RECENT FLIGHT'), btn('RETURN HOME', 'primary-btn', () => app.home(), { autofocus: true }));
    root.append(wrap);
    return;
  }

  const reveal = lastRevealedRun !== result.runId && !result.alreadySettled && !app.setting().reduceMotion
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  lastRevealedRun = result.runId;
  if (reveal) wrap.classList.add('revealing');
  const { facts } = result;
  const ship = SHIPS[snap.shipId];
  const outcome = result.success ? 'success' : facts.terminal === 'quit' ? 'quit' : 'fail';
  const banner = ce('header', `result-banner ${outcome}`);
  const craft = ce('div', 'result-craft');
  const paint = app.profile.paintColors(snap.shipId, snap.stats.paintId);
  craft.append(portrait(app.textures.ships[snap.shipId], paint.primary, 152), ce('b', '', ship.name));
  const head = ce('div', 'result-head-left');
  head.append(ce('div', 'result-sub', result.subtitle), ce('h1', 'screen-title', result.title));
  if (snap.mode !== 'career' || !result.success) head.append(ce('p', 'result-reason', result.reason));
  if (result.nextUnlockText) head.append(ce('p', 'result-hint', result.nextUnlockText));
  const tally = ce('div', 'result-tally');
  const score = ce('b', 'result-score', fmt(facts.score));
  tally.append(ce('span', 'result-label', 'Score'), score, ce('span', '', `${fmtTime(facts.activeTime)} · ${fmt(facts.kills)} kills`));
  banner.append(craft, head, tally);
  wrap.append(banner, actionsFor(app, snap, result));

  if (app.profile.isReadOnly) {
    wrap.append(ce('div', 'notice-banner warn', 'Read-only flight. Rewards and records are previews only.'));
  } else if (result.alreadySettled) {
    wrap.append(ce('div', 'notice-banner warn', 'Rewards already counted for this flight.'));
  }
  if (snap.eligibility.credits) wrap.append(rewardStrip(app, result, reveal));

  const grid = ce('div', 'result-grid');
  const performance = ce('div', 'result-col');
  const details = ce('div', 'result-col');
  const card = (label: string): HTMLElement => {
    const section = ce('section', 'result-card panel-lite');
    section.append(ce('h2', 'result-label', label));
    return section;
  };
  if (result.feats.length) {
    const medals = card('Mission medals');
    for (const feat of result.feats) {
      const row = ce('div', `medal-result${feat.earned ? ' earned' : ''}`);
      const icon = ce('span', 'medal-icon', feat.earned ? '★' : '☆');
      icon.setAttribute('aria-hidden', 'true');
      row.append(icon, ce('b', 'medal-title', feat.label), ce('span', 'medal-detail', feat.detail));
      medals.append(row);
    }
    performance.append(medals);
  }
  if (result.records.length) {
    const records = card('Records');
    for (const record of result.records) {
      const row = ce('div', 'grant-row');
      row.append(ce('span', '', record.label), ce('b', '', record.value));
      if (record.isNewBest) row.append(ce('span', 'new-best', 'NEW BEST'));
      records.append(row);
    }
    performance.append(records);
  }
  if (result.objectiveLines.length) {
    const bossRush = snap.mode === 'bossrush';
    const objectives = card(bossRush ? 'Boss splits' : snap.mode === 'career' ? 'Objectives' : 'Flight stats');
    for (const [index, line] of result.objectiveLines.entries()) {
      const done = line.done || (bossRush && facts.bossSplits?.[index] !== undefined);
      const row = ce('div', `obj-line ${done ? 'done' : 'not-done'}`);
      row.append(ce('span', '', done ? '✓' : '×'), ce('span', '', line.label));
      if (line.detail) row.append(ce('span', 'obj-detail', line.detail));
      objectives.append(row);
    }
    performance.append(objectives);
  }
  if (result.grants.length) {
    const grants = card('Rewards');
    for (const grant of result.grants) {
      const row = ce('div', 'grant-row');
      if (grant.kind === 'unlock' || grant.kind === 'paint') row.append(ce('span', 'grant-kind', grant.kind));
      row.append(ce('span', '', grant.label));
      if (grant.amount !== undefined) row.append(ce('b', '', `+${fmt(grant.amount)} ${grant.kind === 'stars' ? '★' : 'CR'}`));
      grants.append(row);
    }
    details.append(grants);
  }
  details.append(buildDetails(result));
  if (performance.childElementCount) grid.append(performance);
  grid.append(details);
  wrap.append(grid);
  root.append(wrap);
  if (reveal && facts.score > 0) countScore(score, facts.score);
}
