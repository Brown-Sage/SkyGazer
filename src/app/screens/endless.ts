import type { App } from '../App';
import { btn, ce, fmt, portrait } from '../dom';
import { PAYOUT } from '../../content/progression';
import { SHIP_ORDER, SHIPS } from '../../content/ships';
import { previewStats } from '../../run/planner';

export function renderEndless(app: App, root: HTMLElement, choosingShip: boolean): void {
  const profile = app.profile;
  const { fleet, records } = profile.data;
  const selected = app.screenState.endlessShip;
  const id = selected && profile.ownsShip(selected) ? selected : fleet.selectedShip;
  const wrap = ce('div', 'screen-wrap mode-wrap endless-wrap');
  const head = ce('div', 'screen-head');
  const title = ce('div');
  title.append(ce('h1', 'screen-title', choosingShip ? 'Endless · Evolved' : 'Endless'),
    ce('p', 'screen-sub', choosingShip ? 'Choose a ship. Your equipped refits carry into battle.' : 'Survive as many waves as you can. Face a boss every fifth wave.'));
  head.append(title, btn('Flight log', 'ghost-btn small-btn', () => app.go('log'), { focusKey: 'endless-records' }));
  wrap.append(head);
  root.append(wrap);

  if (choosingShip) {
    const panel = ce('section', 'mode-card panel-lite evolved-card');
    const row = ce('div', 'ship-chip-row');
    for (const ship of SHIP_ORDER) {
      if (!profile.ownsShip(ship)) continue;
      const pick = btn(SHIPS[ship].name, `chip-btn ${id === ship ? 'active' : ''}`, () => {
        app.screenState.endlessShip = ship;
        app.refresh(`endless-ship-${ship}`);
      }, { focusKey: `endless-ship-${ship}` });
      pick.setAttribute('aria-pressed', String(id === ship));
      row.append(pick);
    }
    const stats = previewStats(profile, id);
    const ship = SHIPS[id];
    const best = records.evolved[id];
    const art = ce('div', 'mode-art');
    art.append(portrait(app.textures.ships[id], stats.primaryColor, 136));
    panel.append(row, art, ce('h2', 'mode-title', ship.name), ce('p', 'card-text', `${ship.role} · ${ship.primaryName} · ${ship.skillName}`),
      ce('p', 'card-text', `${stats.hull} hull · ${Math.round(stats.speed)} speed · ${stats.dashCd.toFixed(2)} s dash recovery`),
      ce('div', 'mode-best', best ? `Best wave ${best.bestWave} · ${fmt(best.bestScore)} points` : 'No score yet with this ship'),
      btn('Fly Evolved', 'primary-btn', () => app.startFlight({ mode: 'evolved', shipId: id }), { autofocus: true, focusKey: 'endless-evolved-fly' }));
    wrap.append(panel);
    return;
  }

  const grid = ce('div', 'two-col mode-grid');
  for (const classic of [true, false]) {
    const card = ce('section', `mode-card panel-lite ${classic ? 'classic-card' : 'evolved-card'}`);
    const art = ce('div', 'mode-art');
    for (const ship of classic ? ['vanguard'] as const : ['kestrel', 'eclipse', 'hive'] as const) {
      art.append(portrait(app.textures.ships[ship], SHIPS[ship].color, classic || ship === 'eclipse' ? 120 : 72));
    }
    const details = ce('details', 'menu-details');
    details.append(ce('summary', '', 'Flight rules'), ce('p', 'card-text', classic
      ? 'Face the Warden every five waves. Collect shards to charge Nova. No refits, augments or credit rewards.'
      : `Choose an augment every three waves and fight rotating bosses. Earn ${PAYOUT.evolvedBlock} CR per five waves completed, paid on defeat. Restarting or abandoning forfeits credits.`));
    card.append(art, ce('h2', 'mode-title', classic ? 'Classic' : 'Evolved'),
      ce('p', 'card-text', classic ? 'One Vanguard. No upgrades. Beat your score.' : 'Take your own ship and build it up as you fly.'),
      ce('div', 'mode-best', classic ? `Best score · ${fmt(records.classic.best)}` : `Earn up to ${PAYOUT.evolvedMax} CR per flight`),
      classic ? btn('Play Classic', 'primary-btn', () => app.startFlight({ mode: 'classic' }), { autofocus: true, focusKey: 'endless-classic-fly' })
        : btn('Choose ship →', 'primary-btn', () => app.go('endless', 'evolved'), { focusKey: 'endless-choose' }), details);
    grid.append(card);
  }
  wrap.append(grid);
}
