import './freestyle.css';
import type { App } from '../App';
import { ce, btn, selectBox, checkbox, rangeField, field, clear, fmt, hexCss, portrait } from '../dom';
import { REFIT_TRACKS, SHIP_ORDER, SHIPS, primaryFireView } from '../../content/ships';
import { BOSS_ORDER, BOSSES, ENEMY_DEFS, NORMAL_ENEMY_KINDS, SECTORS, SECTOR_ORDER } from '../../content/enemies';
import type { FreestyleSetup, FreestylePreset } from '../../run/types';
import type { EnemyKind, SectorId } from '../../content/enemies';
import type { ShipId } from '../../content/ships';
import { previewStats } from '../../run/planner';
import { bossNameVisible } from '../info';

const PRESETS: Record<FreestylePreset, { name: string; hint: string; art: EnemyKind[] }> = {
  range: { name: 'Target Range', hint: 'Test your damage', art: ['dummy'] },
  swarm: { name: 'Swarm', hint: 'Face twice the enemies', art: ['darter', 'grunt', 'darter'] },
  bosslab: { name: 'Boss Lab', hint: 'Practice any phase', art: ['boss'] },
  custom: { name: 'Custom', hint: 'Build your own waves', art: ['mirror', 'tank', 'shooter'] },
};

function disclosure(label: string, key: string): HTMLDetailsElement {
  const details = ce('details', 'practice-disclosure');
  const summary = ce('summary', '', label);
  summary.tabIndex = 0;
  summary.dataset.focusKey = key;
  details.append(summary);
  return details;
}

export function renderFreestyle(app: App, root: HTMLElement): void {
  const profile = app.profile;
  const setup = structuredClone(profile.data.preferences.freestyle);
  const wrap = ce('div', 'screen-wrap freestyle-wrap');
  const head = ce('header');
  head.append(
    ce('h1', 'screen-title', 'FREESTYLE'),
    ce('p', 'screen-sub', 'Try every ship and refit for free. No Credits, unlocks or records.'),
  );

  const presets = ce('div', 'preset-row');
  presets.setAttribute('role', 'group');
  presets.setAttribute('aria-label', 'Practice preset');
  for (const id of Object.keys(PRESETS) as FreestylePreset[]) {
    const { name, hint, art } = PRESETS[id];
    const card = btn('', 'preset-btn', () => {
      card.focus({ preventScroll: true });
      if (setup.preset === id) return;
      // The planner applies locked rules. Keep the player's custom settings intact.
      commit({ preset: id });
      renderPreset();
    }, { focusKey: `freestyle-preset-${id}` });
    card.dataset.preset = id;
    const image = ce('span', 'practice-art');
    image.setAttribute('aria-hidden', 'true');
    for (const kind of art) {
      const enemy = ENEMY_DEFS[kind];
      image.append(portrait(app.textures[enemy.tex], enemy.color, 96));
    }
    card.append(image, ce('strong', '', name), ce('span', 'practice-hint', hint));
    presets.append(card);
  }

  const layout = ce('div', 'freestyle-layout');
  const shipPanel = ce('section', 'practice-ship');
  const stage = ce('div', 'preview-stage js-preview-stage');
  const loadout = ce('div', 'practice-loadout');
  const shipSelect = selectBox(
    SHIP_ORDER.map((id) => ({
      value: id,
      label: `${SHIPS[id].name} · ${SHIPS[id].role}${profile.ownsShip(id) ? '' : ' (loan)'}`,
    })),
    setup.ship,
    (v) => commit({ ship: v as ShipId }),
  );
  shipSelect.dataset.focusKey = 'freestyle-ship';
  const quickStats = ce('div', 'practice-stats');
  loadout.append(field('Ship', shipSelect), quickStats);
  const shipDetails = disclosure('Ship stats & abilities', 'freestyle-ship-details');
  const info = ce('div', 'side-info');
  shipDetails.append(info);
  shipPanel.append(stage, loadout, shipDetails);

  const controls = ce('section', 'freestyle-controls panel-lite');
  layout.append(shipPanel, controls);
  const advanced = disclosure('Advanced options', 'freestyle-advanced');
  const options = ce('div', 'practice-options');
  advanced.append(options);

  const footer = ce('footer', 'fly-row');
  const flight = ce('div', 'practice-flight');
  const title = ce('strong');
  const location = ce('span');
  const reason = ce('span', 'fly-reason');
  reason.setAttribute('role', 'status');
  flight.append(title, location, reason);
  const fly = btn('LAUNCH', 'primary-btn', () => {
    app.startFlight({ mode: 'freestyle', freestyle: setup });
  }, { focusKey: 'freestyle-fly', autofocus: true });
  footer.append(flight, fly);
  wrap.append(head, presets, layout, advanced, footer);
  root.append(wrap);

  function commit(patch: Partial<FreestyleSetup>): void {
    Object.assign(setup, patch);
    profile.setFreestyle(setup);
    if (patch.ship || patch.refit || patch.cooldowns) updateShip(Boolean(patch.ship));
    if (patch.preset || patch.ship || patch.arena || patch.boss || patch.bossPhase || patch.roster) updateLaunch();
  }

  function updateLaunch(): void {
    const bossLab = setup.preset === 'bosslab';
    const arena = bossLab ? BOSSES[setup.boss].sector : setup.preset === 'range' ? 'relay' : setup.arena;
    title.textContent = `${PRESETS[setup.preset].name} · ${SHIPS[setup.ship].name}`;
    location.textContent = SECTORS[arena].name + (bossLab ? ` · Phase ${setup.bossPhase}` : '');
    const error = flyDisableReason(setup);
    fly.disabled = error !== null;
    location.hidden = fly.disabled;
    reason.textContent = error ?? '';
  }

  function renderPreset(): void {
    for (const card of presets.querySelectorAll('button')) {
      const selected = card.dataset.preset === setup.preset;
      card.classList.toggle('active', selected);
      card.setAttribute('aria-pressed', String(selected));
    }
    clear(controls);
    clear(options);
    if (setup.preset === 'range') {
      controls.append(
        ce('h2', 'card-title', SECTORS.relay.name),
        ce('p', 'card-text', `Track DPS, hits and time to kill against a ${fmt(ENEMY_DEFS.dummy.hp)} HP dummy. It resets after each kill.`),
        ce('p', 'card-note mint', 'No hazards, hull damage or core drops.'),
      );
    } else if (setup.preset === 'bosslab') {
      renderBossLab();
    } else {
      renderWaves();
    }
    renderAdvanced();
  }

  function renderBossLab(): void {
    const boss = ce('div');
    function updateBossList(): void {
      const choices = BOSS_ORDER.map((id, i) => ({
        value: id,
        label: bossNameVisible(profile, id)
          ? `${BOSSES[id].name} · ${BOSSES[id].subtitle}`
          : `Undiscovered boss #${i + 1}`,
      }));
      boss.replaceChildren(field('Boss', selectBox(choices, setup.boss, (v) => commit({ boss: v as FreestyleSetup['boss'] }))));
    }
    updateBossList();
    const phase = selectBox(
      [1, 2, 3].map((n) => ({ value: String(n), label: `Phase ${n}` })),
      String(setup.bossPhase),
      (v) => commit({ bossPhase: Number(v) as FreestyleSetup['bossPhase'] }),
    );
    const reveal = checkbox('Reveal boss names (spoilers)', profile.data.preferences.revealBossNames, (v) => {
      profile.setRevealBossNames(v);
      updateBossList();
    });
    const revealInput = reveal.querySelector('input')!;
    revealInput.dataset.focusKey = 'freestyle-reveal';
    revealInput.disabled = profile.isReadOnly;
    controls.append(boss, field('Starting phase', phase), reveal);
  }

  function renderWaves(): void {
    const arena = selectBox(
      SECTOR_ORDER.map((id) => ({ value: id, label: `${SECTORS[id].name} · ${SECTORS[id].hazardName}` })),
      setup.arena,
      (v) => commit({ arena: v as SectorId }),
    );
    const waves = ce('div', 'form-grid');
    waves.append(
      field('Starting wave (1–50)', numberInput(setup.startingWave, 1, 50, (v) => commit({ startingWave: v }), 'freestyle-startwave')),
      field('Length', selectBox(
        [
          { value: '1', label: '1 wave' },
          { value: '3', label: '3 waves' },
          { value: '5', label: '5 waves' },
          { value: '10', label: '10 waves' },
          { value: 'endless', label: 'Endless' },
        ],
        setup.length,
        (v) => commit({ length: v as FreestyleSetup['length'] }),
      )),
    );
    controls.append(field('Arena', arena), waves);
    if (setup.preset === 'swarm') {
      controls.append(ce('p', 'card-note', 'Grunts and Darters only · 2× density'));
    } else {
      controls.append(ce('p', 'card-note', 'Choose enemies and density in Advanced options.'));
    }
  }

  function renderAdvanced(): void {
    const refits = ce('div', 'refit-pick');
    REFIT_TRACKS.forEach((track, i) => {
      const ranks = ['Rank 0', ...track.ranks.map((bonus, rank) => `Rank ${rank + 1} · ${bonus}`)];
      refits.append(field(track.name, selectBox(
        ranks.map((label, rank) => ({ value: String(rank), label })),
        String(setup.refit[i]),
        (v) => {
          const refit: FreestyleSetup['refit'] = [...setup.refit];
          refit[i] = Number(v);
          commit({ refit });
        },
      )));
    });
    options.append(ce('h3', 'section-kicker', 'TEMPORARY REFITS'), refits);

    const rules = ce('div', 'toggle-grid');
    rules.append(
      field('Cooldowns', selectBox(
        [{ value: 'normal', label: 'Normal' }, { value: 'instant', label: 'Instant' }],
        setup.cooldowns,
        (v) => commit({ cooldowns: v as FreestyleSetup['cooldowns'] }),
      )),
      field('Ultimate', selectBox(
        [{ value: 'normal', label: 'Normal charge' }, { value: 'infinite', label: 'Infinite' }],
        setup.ult,
        (v) => commit({ ult: v as FreestyleSetup['ult'] }),
      )),
    );
    if (setup.preset !== 'range') {
      rules.append(
        checkbox('Hull damage', setup.hullDamage, (v) => commit({ hullDamage: v })),
        checkbox('Core drops', setup.coreDrops, (v) => commit({ coreDrops: v })),
      );
    }
    if (setup.preset === 'custom' || setup.preset === 'swarm') {
      rules.append(rangeField('Enemy speed', 0.5, 1.5, 0.05, setup.enemySpeed, (v) => `×${v.toFixed(2)}`, (v) => commit({ enemySpeed: v })));
      if (setup.preset === 'custom') {
        rules.append(rangeField('Density', 0.5, 2, 0.1, setup.density, (v) => `×${v.toFixed(1)}`, (v) => commit({ density: v })));
      }
    }
    options.append(ce('h3', 'section-kicker', 'RULES'), rules);
    if (setup.preset === 'custom') {
      const roster = ce('div', 'roster-grid');
      for (const kind of NORMAL_ENEMY_KINDS) {
        const enemy = ENEMY_DEFS[kind];
        const choice = checkbox(enemy.name, setup.roster.includes(kind), (v) => {
          commit({ roster: v ? [...setup.roster, kind] : setup.roster.filter((k) => k !== kind) });
        });
        choice.querySelector('input')!.after(portrait(app.textures[enemy.tex], enemy.color, 32));
        roster.append(choice);
      }
      options.append(ce('h3', 'section-kicker', 'ENEMIES'), roster);
    }
    const seed = ce('input', 'input');
    seed.type = 'text';
    seed.maxLength = 32;
    seed.placeholder = 'Leave blank for a random run';
    seed.value = setup.seed;
    seed.dataset.focusKey = 'freestyle-seed';
    seed.addEventListener('change', () => commit({ seed: seed.value.trim() }));
    options.append(field('Seed', seed));
  }

  function updateShip(changed: boolean): void {
    const ship = SHIPS[setup.ship];
    if (changed) {
      shipPanel.style.setProperty('--ship-color', hexCss(ship.color));
      app.setPreview(setup.ship, 'stock', stage);
    }
    clear(quickStats);
    clear(info);
    const st = previewStats(profile, setup.ship, setup.refit, null, 'stock');
    const fire = primaryFireView(setup.ship, null);
    const stats = ce('div', 'stat-grid');
    const add = (parent: HTMLElement, k: string, v: string): void => {
      const row = ce('div', 'stat-box');
      row.append(ce('span', '', k), ce('b', '', v));
      parent.append(row);
    };
    const instant = setup.cooldowns === 'instant';
    add(quickStats, 'HULL', String(Math.round(st.hull)));
    add(quickStats, 'SPEED', `${Math.round(st.speed)} u/s`);
    add(quickStats, 'DASH', instant ? 'Instant' : `${st.dashCd.toFixed(2)} s`);
    add(stats, 'AIMED VOLLEYS', `${fire.volleysPerSecond.toFixed(2)}/s`);
    add(stats, 'PROJECTILES', setup.ship === 'kestrel' ? '2–3/volley' : `${fire.projectilesPerVolley}/volley`);
    add(stats, 'RHYTHM', fire.rhythm);
    add(stats, 'SKILL RECOVERY', instant ? 'Instant' : `${(st.skillCooldown * (1 - st.cooldownReduction)).toFixed(2)} s`);
    add(stats, 'SHARD CHARGE', `×${st.shardCharge.toFixed(2)}`);
    info.append(ce('p', 'card-text', ship.blurb), stats, ce('p', 'card-note', fire.summary));
    const abilities = ce('div', 'ability-list');
    const line = (tag: string, text: string): void => {
      const row = ce('div', 'ability-line');
      row.append(ce('span', 'ability-tag', tag), ce('span', '', text));
      abilities.append(row);
    };
    line('PRIMARY', `${ship.primaryName} — ${ship.primaryDesc}`);
    line('PASSIVE', `${ship.passiveName} — ${ship.passiveDesc}`);
    line('SKILL', `${ship.skillName} — ${ship.skillDesc}`);
    line('CORE', `${ship.coreName} — ${ship.coreDesc}`);
    line('ULTIMATE', `${ship.ultName} — ${ship.ultDesc}`);
    info.append(abilities);
  }

  renderPreset();
  updateShip(true);
  updateLaunch();
}

function flyDisableReason(setup: FreestyleSetup): string | null {
  if (setup.preset === 'custom') {
    if (!setup.roster.some((k) => k !== 'boss' && k !== 'dummy')) return 'Pick an enemy in Advanced options.';
    if (!['1', '3', '5', '10', 'endless'].includes(setup.length)) return 'Choose a valid wave length.';
    if (setup.startingWave < 1 || setup.startingWave > 50) return 'Starting wave must be 1–50.';
  }
  if (setup.preset === 'bosslab' && !BOSSES[setup.boss]) return 'Pick a boss.';
  return null;
}

function numberInput(
  value: number,
  min: number,
  max: number,
  onChange: (v: number) => void,
  focusKey: string,
): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'number';
  input.className = 'input';
  input.min = String(min);
  input.max = String(max);
  input.value = String(value);
  input.dataset.focusKey = focusKey;
  input.addEventListener('change', () => {
    const v = Math.max(min, Math.min(max, Math.round(Number(input.value) || min)));
    input.value = String(v);
    onChange(v);
  });
  return input;
}
