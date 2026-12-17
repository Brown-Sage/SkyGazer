import './career.css';
import type { App } from '../App';
import { btn, ce, fmtTime, portrait, stars } from '../dom';
import { SECTORS } from '../../content/enemies';
import { MISSIONS, MISSION_MAP, featLabel, type MissionDef } from '../../content/missions';
import { PAYOUT, SHIP_OFFERS, STATIONS } from '../../content/progression';
import { SHIPS, SHIP_ORDER } from '../../content/ships';
import { bossDisplayName, bossNameVisible, missionPrimaryText, missionThreats, shipSummary } from '../info';

const route = STATIONS.map((station) => ({
  ...station,
  missions: MISSIONS.filter((m) => m.sector === station.sector),
}));

export function renderCareer(app: App, root: HTMLElement, param?: unknown): void {
  const { profile } = app;
  const { career, fleet, settings } = profile.data;
  const requested = (param as { missionId?: string } | undefined)?.missionId;
  const id = app.screenState.careerMission ?? requested ?? profile.nextIncompleteMission() ?? MISSIONS[MISSIONS.length - 1].id;
  const initial = MISSION_MAP[id] ?? MISSIONS[0];
  const wrap = ce('div', 'screen-wrap career-wrap');
  const head = ce('div', 'screen-head');
  const title = ce('div');
  title.append(ce('h1', 'screen-title', 'CAREER'), ce('p', 'screen-sub', 'Clear missions to advance. Beat each boss to restore its station.'));
  const stats = ce('div', 'head-stats');
  stats.append(
    ce('div', 'stat-chip', `${profile.restoredStations()}/${route.length} ONLINE`),
    ce('div', 'stat-chip', `${profile.totalStars()}/${MISSIONS.length * 3} STARS`),
    ce('div', 'stat-chip', `${fleet.ownedShips.length}/${SHIP_ORDER.length} SHIPS`),
  );
  head.append(title, stats);
  wrap.append(head);
  if (settings.unlockAll) wrap.append(ce('div', 'notice-banner mint', 'All missions unlocked in Settings.'));
  if (profile.careerComplete()) {
    wrap.append(ce('div', 'notice-banner mint', 'Crown Array online. Replay missions for medals or take on Boss Rush.'));
  }

  const map = ce('nav', 'route-map panel-lite');
  map.setAttribute('aria-label', 'Career sectors');
  const layout = ce('div', 'career-layout');
  const list = ce('section', 'route-list panel-lite');
  const brief = ce('section', 'route-brief panel-lite');
  const dock = ce('div', 'route-dock panel-lite');
  const ship = fleet.selectedShip;
  const hull = portrait(app.textures.ships[ship], profile.paintColors(ship, fleet.ships[ship].paint).primary, 120);
  const refit = ce('button', 'ghost-btn small-btn');
  refit.append(hull, ce('b', 'route-ship', SHIPS[ship].name), ce('span', '', 'HANGAR'));
  refit.type = 'button';
  refit.dataset.focusKey = 'career-refit';
  refit.addEventListener('click', () => app.go('hangar', { returnTo: 'career', missionId: app.screenState.careerMission }));
  const action = ce('div', 'route-action');
  dock.append(refit, action);
  layout.append(list, brief);
  wrap.append(map, layout, dock);
  root.append(wrap);

  for (const station of route) {
    const { missions, sector, bossMission, n } = station;
    const info = SECTORS[sector];
    const online = career.missions[bossMission].cleared;
    const cleared = missions.reduce((n, m) => n + Number(career.missions[m.id].cleared), 0);
    const next = missions.find((m) => !career.missions[m.id].cleared && profile.isMissionUnlocked(m.id));
    const available = next ?? missions.find((m) => profile.isMissionUnlocked(m.id));
    const status = online ? 'Online' : available ? `${cleared}/${missions.length} cleared` : 'Locked';
    const node = ce('button', 'route-sector');
    node.type = 'button';
    node.dataset.focusKey = `career-sector-${sector}`;
    node.dataset.sector = sector;
    node.style.setProperty('--sector', info.accentDim);
    node.classList.toggle('online', online);
    node.classList.toggle('locked', !available);
    const orbit = ce('span', 'route-orbit', String(n).padStart(2, '0'));
    orbit.append(portrait(app.textures.planet, info.color, 192));
    node.append(orbit, ce('b', '', info.name), ce('span', 'route-status', status));
    node.addEventListener('click', () => {
      if (node.getAttribute('aria-pressed') !== 'true') showSector(available ?? missions[0]);
    });
    map.append(node);
  }
  showSector(initial);

  function showSector(selected: MissionDef): void {
    const station = route.find((s) => s.sector === selected.sector)!;
    const sector = SECTORS[selected.sector];
    for (const node of map.children) {
      node.setAttribute('aria-pressed', String(node.getAttribute('data-sector') === selected.sector));
    }
    layout.style.setProperty('--sector', sector.accentDim);
    const heading = ce('h2', 'route-heading', sector.stationName);
    heading.append(ce('span', 'route-label', `Sector ${station.n}`));
    const grid = ce('div', 'mission-grid');
    list.replaceChildren(heading, grid);
    for (const m of station.missions) {
      const unlocked = profile.isMissionUnlocked(m.id);
      const node = ce('button', 'mission-node');
      node.type = 'button';
      node.dataset.focusKey = `career-mission-${m.id}`;
      node.classList.toggle('locked', !unlocked);
      node.classList.toggle('cleared', career.missions[m.id].cleared);
      node.classList.toggle('boss-node', m.isBoss);
      const name = ce('span', 'mission-name', m.name);
      if (m.isBoss) name.append(ce('span', 'route-boss', 'Boss'));
      const earned = profile.starsFor(m.id);
      const progress = ce('span', unlocked ? 'mission-stars' : 'mission-lock', unlocked ? stars(earned) : 'Locked');
      if (unlocked) {
        progress.setAttribute('role', 'img');
        progress.setAttribute('aria-label', `${earned} of 3 stars`);
      }
      node.append(ce('span', 'mission-id', m.id), name, progress);
      node.addEventListener('click', () => {
        if (app.screenState.careerMission !== m.id) selectMission(m);
      });
      grid.append(node);
    }
    selectMission(selected);
  }

  function selectMission(m: MissionDef): void {
    app.screenState.careerMission = m.id;
    const lock = profile.lockReasonFor(m.id);
    for (const node of list.querySelectorAll<HTMLButtonElement>('.mission-node')) {
      const active = node.dataset.focusKey === `career-mission-${m.id}`;
      node.classList.toggle('selected', active);
      node.setAttribute('aria-pressed', String(active));
      node.toggleAttribute('data-autofocus', active && !!lock);
    }
    const rec = career.missions[m.id];
    const sector = SECTORS[m.sector];
    const header = ce('div', 'route-heading');
    const title = ce('h2', 'brief-title', `${m.id} · ${m.name}`);
    title.setAttribute('aria-live', 'polite');
    const time = rec.bestTime === null ? m.duration : `${m.duration} · Best ${fmtTime(rec.bestTime)}`;
    header.append(title, ce('span', 'route-time', time));
    const hiddenBoss = m.isBoss && !bossNameVisible(profile, sector.boss);
    const objective = hiddenBoss ? 'Defeat the station boss' : m.isBoss ? `Defeat ${bossDisplayName(profile, sector.boss)}` : missionPrimaryText(m);
    brief.replaceChildren(
      header,
      ce('h3', 'route-label', 'Primary objective'),
      medal(objective, rec.cleared),
      ce('h3', 'route-label', 'Optional medals'),
      medal(featLabel(m.featA), rec.featA),
      medal(featLabel(m.featB), rec.featB),
    );
    const reward = rec.cleared ? PAYOUT.careerReplayClear : m.isBoss ? PAYOUT.careerBossClear : PAYOUT.careerClear;
    const payout = ce('p', 'route-reward', `${reward} CR ${rec.cleared ? 'replay' : 'first clear'}`);
    if (!rec.featA || !rec.featB) payout.append(` · +${PAYOUT.careerNewStar} CR per new medal`);
    brief.append(payout);
    const offer = SHIP_OFFERS.find((o) => o.mission === m.id);
    if (offer && !fleet.ownedShips.includes(offer.ship)) {
      brief.append(ce('p', 'brief-note', `${rec.cleared ? 'In Hangar' : 'Clear to unlock'}: ${SHIPS[offer.ship].name} · ${offer.price} CR`));
    }
    const details = ce('details', 'route-details');
    const summary = ce('summary', '', 'Arena & loadout');
    summary.tabIndex = 0;
    details.append(summary);
    if (!hiddenBoss) details.append(ce('p', '', m.blurb));
    details.append(ce('p', '', `${sector.hazardName}: ${sector.hazardDesc}`), ce('p', '', sector.lesson));
    if (!m.isBoss) details.append(ce('p', '', `Threats: ${missionThreats(m).join(' · ')}`));
    details.append(ce('p', '', shipSummary(profile, ship)));
    brief.append(details);

    const launch = btn(lock ? 'LOCKED' : `LAUNCH ${m.id}`, 'primary-btn', () => {
      app.startFlight({ mode: 'career', missionId: m.id, shipId: ship });
    }, { disabled: !!lock, autofocus: !lock, focusKey: 'career-launch' });
    action.replaceChildren(launch);
    if (lock) action.prepend(ce('span', 'route-lock', lock));
  }
}

function medal(label: string, earned: boolean): HTMLElement {
  const row = ce('div', 'medal-row');
  const icon = ce('span', earned ? 'medal-star earned' : 'medal-star', stars(Number(earned), 1));
  icon.setAttribute('role', 'img');
  icon.setAttribute('aria-label', earned ? 'Earned' : 'Not earned');
  row.append(icon, ce('span', '', label));
  return row;
}
