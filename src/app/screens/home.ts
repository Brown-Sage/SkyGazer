import type { App } from '../App';
import { ce, btn, hexCss } from '../dom';
import { SHIPS, type ShipId } from '../../content/ships';
import { MISSIONS, MISSION_MAP } from '../../content/missions';
import { BOSSES, SECTORS } from '../../content/enemies';
import { missionPrimaryText } from '../info';

const destinations = [
  ['endless', 'Endless', 'Classic & Evolved', '∞'],
  ['freestyle', 'Freestyle', 'Practice with any ship', '◇'],
  ['challenges', 'Challenges', 'Daily Signal & Boss Rush', '★'],
  ['log', 'Flight log', 'Records & medals', '▤'],
] as const;

export function renderHome(app: App, root: HTMLElement): void {
  const profile = app.profile;
  const { fleet, preferences } = profile.data;
  const shipId = fleet.selectedShip;
  const ship = SHIPS[shipId];
  const paint = fleet.ships[shipId].paint;
  const next = profile.nextIncompleteMission();
  const mission = MISSION_MAP[next ?? '5-04'];
  const stars = profile.totalStars();
  const restored = profile.restoredStations();
  const wrap = ce('div', 'home-wrap');
  const hero = ce('div', 'home-grid');
  const career = ce('section', 'home-career');
  const launchLabel = !next ? 'Replay finale' : next === '1-01' && !stars ? 'Start career' : 'Continue career';
  const actions = ce('div', 'home-actions');
  actions.append(
    btn(launchLabel, 'primary-btn', () => app.startFlight({ mode: 'career', missionId: mission.id, shipId }),
      { autofocus: true, focusKey: 'home-card-primary' }),
    btn('Mission brief', 'ghost-btn', () => app.go('career', { missionId: mission.id }),
      { focusKey: 'home-card-secondary' }),
  );
  const progress = ce('div', 'home-progress');
  progress.append(
    ce('span', '', `${stars}/60 stars`),
    ce('span', '', `${restored}/5 stations restored`),
    btn('Career map', 'home-link', () => app.go('career'), { focusKey: 'home-nav-career' }),
  );
  career.append(
    ce('div', 'home-eyebrow', `Career   /   Mission ${mission.id}`),
    ce('h1', '', mission.name),
    ce('div', 'home-meta', `${SECTORS[mission.sector].name}  ·  ${mission.duration}`),
    ce('p', '', missionPrimaryText(mission)),
    actions,
    progress,
  );

  const dock = btn('', 'home-dock', () => app.go('hangar'), { focusKey: 'home-change-ship' });
  dock.style.setProperty('--hull', hexCss(profile.paintColors(shipId, paint).primary));
  const stage = ce('span', 'preview-stage js-preview-stage');
  stage.id = 'home-preview';
  dock.append(stage, ce('strong', '', ship.name), ce('span', 'home-meta', ship.role),
    ce('span', 'home-link', 'Change ship · Hangar'));
  hero.append(career, dock);

  const nav = ce('nav', 'home-nav');
  nav.setAttribute('aria-label', 'More destinations');
  for (const [id, title, hint, icon] of destinations) {
    const item = ce('button', 'home-destination');
    item.type = 'button';
    item.dataset.focusKey = `home-nav-${id}`;
    const glyph = ce('span', 'home-glyph', icon);
    glyph.setAttribute('aria-hidden', 'true');
    item.append(glyph, ce('strong', '', title), ce('span', 'home-hint', hint));
    if (preferences.lastDestination === id) item.title = 'Last visited';
    item.addEventListener('click', () => app.go(id));
    nav.append(item);
  }

  const footer = ce('footer', 'home-footer');
  footer.append(
    btn('Quick play: Classic', 'home-link', () => app.startFlight({ mode: 'classic' }),
      { focusKey: 'home-quick-classic' }),
    btn('Replay last Freestyle setup', 'home-link',
      () => app.startFlight({ mode: 'freestyle', freestyle: preferences.freestyle }),
      { focusKey: 'home-quick-freestyle' }),
  );
  if (profile.saveStatus === 'saved') footer.append(ce('span', '', 'Saved locally'));
  wrap.append(hero, nav, footer);
  root.append(wrap);
  app.setPreview(shipId, paint, stage);
}

export function homeMissionLabel(id: string): string {
  const m = MISSIONS.find((x) => x.id === id);
  return m ? `${m.id} · ${m.name}` : id;
}

export function bossLabel(id: keyof typeof BOSSES): string {
  return BOSSES[id].name;
}

export function shipLabel(id: ShipId): string {
  return SHIPS[id].name;
}
