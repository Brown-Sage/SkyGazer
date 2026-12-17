import type { App } from '../App';
import { btn, ce, fmt, fmtTime, portrait } from '../dom';
import { BOSS_ORDER, BOSSES } from '../../content/enemies';
import { SHIP_ORDER, SHIPS } from '../../content/ships';
import { DAILY_MODIFIERS, PAYOUT } from '../../content/progression';
import { dailyChallengeFor, utcDateKey } from '../../run/planner';
import { bossDisplayName, bossNameVisible } from '../info';

export function renderChallenges(app: App, root: HTMLElement): () => void {
  const profile = app.profile;
  const { records, economy, fleet } = profile.data;
  const wrap = ce('div', 'screen-wrap mode-wrap challenges-wrap');
  const grid = ce('div', 'two-col mode-grid');
  wrap.append(ce('h1', 'screen-title', 'Challenges'), grid);
  root.append(wrap);

  const daily = dailyChallengeFor(utcDateKey());
  const mod = DAILY_MODIFIERS[daily.modifier];
  const claimed = economy.dailyClaims.includes(daily.dateKey);
  const day = ce('section', 'mode-card panel-lite daily-card');
  const clock = ce('div', 'mode-clock');
  const art = ce('div', 'mode-art');
  const ship = SHIPS[daily.shipId];
  art.append(portrait(app.textures.ships[ship.id], ship.color, 100));
  const reward = `${PAYOUT.dailyComplete} CR`;
  day.append(clock, ce('h2', 'mode-title', 'Daily Signal'), art,
    ce('strong', 'mode-reward', claimed ? `${reward} claimed today` : `+${reward} on your first clear today`),
    ce('p', 'card-text', `Fly a stock ${ship.name} through four waves, then defeat ${bossDisplayName(profile, daily.boss)}.`),
    ce('p', 'card-text', `${mod.name} · ${mod.desc}`),
    ce('div', 'mode-best', `Today's best · ${fmt(records.daily[daily.dateKey]?.bestScore ?? 0)}`),
    btn(claimed ? 'Beat your score' : 'Fly Daily Signal', 'primary-btn', () => {
      if (utcDateKey() !== daily.date) app.refresh('daily-start');
      else app.startFlight({ mode: 'daily' });
    }, { autofocus: true, focusKey: 'daily-start' }));
  grid.append(day);

  const rush = ce('section', 'mode-card panel-lite rush-card');
  const route = ce('ol', 'boss-route');
  for (const id of BOSS_ORDER) {
    const boss = BOSSES[id];
    const known = bossNameVisible(profile, id);
    const stop = ce('li', known ? 'known' : 'unknown');
    stop.title = bossDisplayName(profile, id);
    stop.setAttribute('aria-label', stop.title);
    stop.append(portrait(app.textures[boss.tex], known ? boss.color : 0x677386, 62));
    route.append(stop);
  }
  rush.append(ce('div', 'mode-clock', 'Time trial · One life'), ce('h2', 'mode-title', 'Boss Rush'), route,
    ce('strong', 'mode-reward', profile.data.career.grantedMilestones.includes('paint:bossrush') ? 'Gauntlet Crimson earned' : 'First clear · Gauntlet Crimson paint'),
    ce('p', 'card-text', 'Defeat all five bosses as fast as possible. Recover one hull after each victory. Only combat time counts.'));
  if (!profile.bossRushUnlocked()) {
    rush.append(ce('p', 'card-text', 'Finish Career mission 5-04 to unlock Boss Rush.'),
      ce('div', 'mode-best', `${profile.restoredStations()} / 5 stations restored`),
      btn('Continue Career', 'ghost-btn', () => app.go('career', { missionId: profile.nextIncompleteMission() }), { focusKey: 'rush-career' }));
  } else {
    const chosen = app.screenState.challengeShip ?? fleet.selectedShip;
    const ships = ce('div', 'ship-chip-row');
    for (const id of SHIP_ORDER) {
      const pick = btn(SHIPS[id].name, `chip-btn ${id === chosen ? 'active' : ''}`, () => {
        app.screenState.challengeShip = id;
        app.refresh(`br-ship-${id}`);
      }, { focusKey: `br-ship-${id}` });
      pick.setAttribute('aria-pressed', String(id === chosen));
      ships.append(pick);
    }
    const best = records.bossRush[chosen];
    rush.append(ce('div', 'mini-head', 'Choose a stock loan ship'), ships,
      ce('div', 'mode-best', best?.bestTime != null ? `Best ${fmtTime(best.bestTime)} · ${best.clears} clears` : 'No clear yet with this ship'),
      btn('Start Boss Rush', 'primary-btn', () => app.startFlight({ mode: 'bossrush', shipId: chosen }), { focusKey: 'br-start' }));
  }
  grid.append(rush);

  const midnight = Date.parse(`${daily.date}T00:00:00Z`) + 86400000;
  function updateClock(): void {
    const left = Math.ceil((midnight - Date.now()) / 1000);
    if (left <= 0 || left > 86400) {
      app.refresh();
      return;
    }
    const digits = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60];
    clock.textContent = `Resets in ${digits.map(n => String(n).padStart(2, '0')).join(':')}`;
  }
  updateClock();
  const timer = window.setInterval(updateClock, 1000);
  return () => window.clearInterval(timer);
}
