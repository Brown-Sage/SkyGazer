import type { App } from '../App';
import { ce, fmt, fmtTime, stars, hexCss, portrait } from '../dom';
import { ARCHIVE, BOSSES, ENEMY_DEFS, SECTOR_ORDER, SECTORS, type BossId, type EnemyKind } from '../../content/enemies';
import { MISSIONS, featLabel } from '../../content/missions';
import { SHIP_ORDER, SHIPS } from '../../content/ships';
import { HISTORY_LIMIT } from '../../profile/profile';
import type { RunSummary, SettledResult } from '../../run/types';
import './flightlog.css';

const tabs = [
  { name: 'Overview', render: overview },
  { name: 'Records', render: records },
  { name: 'Medals', render: medals },
  { name: 'Archive', render: archive },
  { name: 'History', render: history },
];

export function renderFlightLog(app: App, root: HTMLElement): void {
  const wrap = ce('div', 'screen-wrap log-wrap');
  const head = ce('div', 'screen-head');
  const bar = ce('div', 'tab-row');
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Flight log');
  head.append(ce('h1', 'screen-title', 'FLIGHT LOG'), bar);
  wrap.append(head);

  // Keep the selection on this visit when returning from Settings.
  const visit = app.history[app.history.length - 1];
  const views = tabs.map(({ name }) => {
    const button = ce('button', 'tab-btn', name);
    button.type = 'button';
    button.id = `log-tab-${name}`;
    button.setAttribute('role', 'tab');
    const panel = ce('div', 'fl-panel');
    panel.id = `log-panel-${name}`;
    panel.tabIndex = 0;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => {
      select(name);
      button.focus({ preventScroll: true });
    });
    panel.addEventListener('keydown', (event) => {
      // Let the browser scroll long collections instead of cycling menu focus.
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.stopPropagation();
    });
    bar.append(button);
    wrap.append(panel);
    return { button, panel };
  });

  function select(name: string): void {
    visit.param = name;
    views.forEach(({ button, panel }, i) => {
      const active = tabs[i].name === name;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      button.toggleAttribute('data-autofocus', active);
      panel.hidden = !active;
      if (active && !panel.hasChildNodes()) tabs[i].render(app, panel);
    });
  }

  bar.addEventListener('keydown', (event) => {
    const i = views.findIndex(({ button }) => button === event.target);
    let next: number;
    switch (event.key) {
      case 'ArrowRight': next = (i + 1) % tabs.length; break;
      case 'ArrowLeft': next = (i + tabs.length - 1) % tabs.length; break;
      case 'ArrowUp':
        event.stopPropagation();
        return;
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        if (views[i].panel.hidden) select(tabs[i].name);
        views[i].panel.focus();
        return;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    select(tabs[next].name);
    views[next].button.focus();
  });
  select(tabs.find((tab) => tab.name === visit.param)?.name ?? tabs[0].name);
  root.append(wrap);
}

function section(title: string, count?: HTMLElement): HTMLElement {
  const card = ce('section', 'panel-lite fl-section');
  const heading = ce('h2', 'content-title', title);
  if (count) heading.append(count);
  card.append(heading);
  return card;
}

function bests(app: App): HTMLElement {
  const { classic, evolved, bossRush } = app.profile.data.records;
  let score = 0;
  let wave = 0;
  let fastest: number | null = null;
  for (const id of SHIP_ORDER) {
    score = Math.max(score, evolved[id]?.bestScore ?? 0);
    wave = Math.max(wave, evolved[id]?.bestWave ?? 0);
    const time = bossRush[id]?.bestTime;
    if (time != null && (fastest === null || time < fastest)) fastest = time;
  }
  const grid = ce('div', 'fl-bests');
  function best(mode: string, value: string, label: string, color: string): void {
    const card = section(mode);
    card.style.setProperty('--tone', color);
    card.append(ce('strong', '', value), ce('span', 'fl-label', label));
    grid.append(card);
  }
  best('Classic', fmt(classic.best), 'Best score', 'var(--cyan)');
  best('Evolved', fmt(score), `Best score · Best wave ${wave}`, 'var(--mint)');
  best('Boss Rush', fastest === null ? '—' : fmtTime(fastest), 'Fastest clear', 'var(--amber)');
  return grid;
}

function overview(app: App, panel: HTMLElement): void {
  const profile = app.profile;
  const { fleet, records } = profile.data;
  const progress = section('Career progress');
  const grid = ce('div', 'fl-progress');
  function meter(label: string, count: number, total: number, color: string): void {
    const item = ce('div');
    const track = ce('div', 'fl-track');
    const fill = ce('div');
    fill.style.width = `${100 * count / total}%`;
    fill.style.background = color;
    track.append(fill);
    item.append(ce('b', '', `${count} / ${total}`), ce('span', '', label), track);
    grid.append(item);
  }
  meter('Stars', profile.totalStars(), MISSIONS.length * 3, 'var(--amber)');
  meter('Stations restored', profile.restoredStations(), SECTOR_ORDER.length, 'var(--mint)');
  meter('Ships owned', fleet.ownedShips.length, SHIP_ORDER.length, 'var(--cyan)');
  let known = 0;
  for (const entry of ARCHIVE) if (profile.hasArchive(entry.id)) known++;
  meter('Archive entries', known, ARCHIVE.length, 'var(--violet)');
  progress.append(grid);
  if (profile.careerComplete()) progress.append(ce('p', 'fl-note', 'Crown Array restored. Replay missions or take on Boss Rush.'));
  panel.append(bests(app), progress, flights('Recent flights', records.history, 3));
}

function records(app: App, panel: HTMLElement): void {
  const { records, economy } = app.profile.data;
  const fleet = section('Ship records');
  const grid = ce('div', 'fl-ships');
  for (const id of SHIP_ORDER) {
    const ship = SHIPS[id];
    const rush = records.bossRush[id];
    const evolved = records.evolved[id];
    const card = ce('article', 'fl-ship');
    const heading = ce('h3');
    heading.style.color = hexCss(ship.color);
    heading.append(portrait(app.textures.ships[id], ship.color, 44), ship.name);
    const evo = ce('p');
    evo.append(ce('b', '', 'Evolved'), `Best wave ${evolved?.bestWave ?? 0} · ${fmt(evolved?.bestScore ?? 0)} pts`);
    const boss = ce('p');
    const time = rush?.bestTime != null ? fmtTime(rush.bestTime) : '—';
    boss.append(ce('b', '', 'Boss Rush'), `Best ${time} · Clears ${rush?.clears ?? 0}`);
    card.append(heading, evo, boss);
    grid.append(card);
  }
  fleet.append(grid);
  const daily = section('Daily Signal');
  const keys = Object.keys(records.daily).sort().reverse();
  if (!keys.length) daily.append(ce('p', 'fl-note', 'Complete a Daily Signal to post your first score.'));
  else {
    const table = ce('table', 'fl-daily');
    const header = table.createTHead().insertRow();
    for (const label of ['Date / rules', 'Best score', 'Reward']) header.append(ce('th', '', label));
    const body = table.createTBody();
    const claimed = new Set(economy.dailyClaims);
    for (const key of keys) {
      const row = body.insertRow();
      row.append(ce('td', '', key), ce('td', '', fmt(records.daily[key].bestScore)),
        ce('td', '', claimed.has(key) ? 'Claimed' : '—'));
    }
    daily.append(table);
  }
  panel.append(bests(app), fleet, daily);
}

function medals(app: App, panel: HTMLElement): void {
  const profile = app.profile;
  panel.append(ce('p', 'fl-note', `${profile.totalStars()} / ${MISSIONS.length * 3} stars · Clear a mission to advance. Earn its two medals on any clear.`));
  for (const sectorId of SECTOR_ORDER) {
    const sector = SECTORS[sectorId];
    const grid = ce('div', 'fl-missions');
    let total = 0;
    for (const m of MISSIONS) {
      if (m.sector !== sectorId) continue;
      const rec = profile.data.career.missions[m.id];
      const count = profile.starsFor(m.id);
      total += count;
      const card = ce('article', 'fl-mission');
      const line = ce('div', 'fl-label', `${m.id}${m.isBoss ? ' · Boss' : ''}`);
      const rating = ce('span', 'stars-cell', stars(count));
      rating.setAttribute('role', 'img');
      rating.setAttribute('aria-label', `${count} of 3 stars`);
      line.append(rating);
      card.append(line, ce('h3', '', m.name));
      for (const key of ['featA', 'featB'] as const) {
        const earned = rec?.[key];
        const feat = ce('p', earned ? 'fl-earned' : '');
        const icon = ce('b', '', earned ? '✓' : '○');
        icon.setAttribute('role', 'img');
        icon.setAttribute('aria-label', earned ? 'Earned' : 'Not earned');
        feat.append(icon, featLabel(m[key]));
        card.append(feat);
      }
      const best = rec?.bestTime != null ? fmtTime(rec.bestTime) : '—';
      card.append(ce('footer', '', rec?.cleared ? `Best ${best} · ${fmt(rec.bestScore)} pts` : 'Not cleared'));
      grid.append(card);
    }
    const group = section(sector.name, ce('span', 'stars-cell', `${total} / ${grid.childElementCount * 3} ★`));
    group.style.setProperty('--tone', hexCss(sector.color));
    group.append(grid);
    panel.append(group);
  }
}

function archive(app: App, panel: HTMLElement): void {
  panel.append(ce('p', 'fl-note', 'Encounter enemies and bosses in flight to reveal their portraits and tactics.'));
  for (const family of ['Enemy', 'Boss'] as const) {
    const grid = ce('div', 'fl-collection');
    let known = 0;
    for (const [index, entry] of ARCHIVE.entries()) {
      if (entry.family !== family) continue;
      const unlocked = app.profile.hasArchive(entry.id);
      const card = ce('article', `fl-entry${unlocked ? '' : ' fl-locked'}`);
      const frame = ce('div', 'fl-portrait');
      frame.setAttribute('aria-hidden', 'true');
      card.append(ce('span', 'fl-label', `${family} / ${String(index + 1).padStart(2, '0')}`), frame);
      if (unlocked) {
        known++;
        const def = family === 'Boss' ? BOSSES[entry.id as BossId] : ENEMY_DEFS[entry.id as EnemyKind];
        card.style.setProperty('--tone', hexCss(entry.color));
        frame.append(portrait(app.textures[def.tex], entry.color, 96));
        card.append(ce('h3', '', entry.name), ce('p', '', entry.detail), ce('p', 'fl-tip', entry.tip));
      } else {
        frame.textContent = '?';
        card.append(ce('h3', '', 'Undiscovered'));
      }
      grid.append(card);
    }
    const count = ce('span', 'fl-count', `${known} / ${grid.childElementCount}`);
    const group = section(family === 'Enemy' ? 'Enemies' : 'Bosses', count);
    group.append(grid);
    panel.append(group);
  }
}

function flights(title: string, history: RunSummary[], limit: number): HTMLElement {
  const list = section(title);
  if (!history.length) {
    list.append(ce('p', 'fl-note', 'No flights logged yet. Finish a flight in any mode except Freestyle.'));
    return list;
  }
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  for (let i = 0; i < Math.min(history.length, limit); i++) {
    const flight = history[i];
    const row = ce('article', 'fl-flight');
    const timestamp = Date.parse(flight.dateISO);
    const when = ce('time', '', Number.isNaN(timestamp) ? 'Date unknown' : date.format(timestamp));
    if (!Number.isNaN(timestamp)) when.dateTime = flight.dateISO;
    const mode = ce('div');
    const showWave = flight.mode === 'classic' || flight.mode === 'evolved' || flight.mode === 'daily';
    const wave = showWave && flight.wave > 0 ? ` · Wave ${flight.wave}` : '';
    mode.append(ce('h3', '', flight.label), ce('span', '', SHIPS[flight.shipId].name + wave));
    const stats = ce('div');
    stats.append(ce('b', '', `${fmt(flight.score)} pts`), ce('span', '', fmtTime(flight.timeSec)));
    const result = ce('div');
    const success = flight.outcome === 'success';
    result.append(ce('b', success ? 'fl-earned' : 'fl-failed', success ? 'Success' : 'Failed'), ce('span', '', flight.cause));
    row.append(mode, stats, result, when);
    list.append(row);
  }
  return list;
}

function history(app: App, panel: HTMLElement): void {
  const { records, economy } = app.profile.data;
  panel.append(flights(`Last ${HISTORY_LIMIT} flights`, records.history, HISTORY_LIMIT));
  if (!economy.lastReceipt) return;
  let receipt: Partial<SettledResult>;
  try {
    receipt = JSON.parse(economy.lastReceipt);
  } catch {
    return;
  }
  if (!receipt) return;
  const card = section('Last flight rewards');
  card.append(ce('h3', '', receipt.title), ce('p', 'fl-note', receipt.reason));
  for (const grant of Array.isArray(receipt.grants) ? receipt.grants : []) {
    if (typeof grant?.label !== 'string') continue;
    const row = ce('div', 'grant-row');
    row.append(ce('span', 'grant-kind', String(grant.kind ?? 'note').toUpperCase()), ce('span', '', grant.label));
    if (grant.amount !== undefined) row.append(ce('b', '', `+${grant.amount}`));
    card.append(row);
  }
  card.append(ce('div', 'grant-totals', `Credits +${receipt.creditsTotal ?? 0} · Stars +${receipt.starsEarned ?? 0}`));
  panel.append(card);
}
