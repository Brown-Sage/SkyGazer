import type { App } from '../App';
import { ce, btn, portrait, hexCss } from '../dom';
import { PAINTS } from '../../content/enemies';
import { keyLabel } from '../../content/controls';
import { REFIT_COST, REFIT_TRACKS, SHIP_ORDER, SHIPS, primaryFireView, type RefitTrack, type ShipId } from '../../content/ships';
import { MISSIONS } from '../../content/missions';
import { SHIP_OFFERS } from '../../content/progression';
import { previewStats } from '../../run/planner';
import { shipSummary } from '../info';

type HangarTab = 'fleet' | 'refit' | 'paint' | 'test';

const TAB_LABEL: Record<HangarTab, string> = {
  fleet: 'Fleet',
  refit: 'Refit',
  paint: 'Paint',
  test: 'Test Flight',
};

export function renderHangar(app: App, root: HTMLElement, param?: unknown): void {
  const profile = app.profile;
  const p = (param ?? {}) as { returnTo?: string; missionId?: string };
  const testing = profile.data.settings.unlockAll;
  const owned = profile.data.fleet.ownedShips;
  let shipId = app.screenState.hangarShip ?? profile.data.fleet.selectedShip;
  if (!SHIP_ORDER.includes(shipId)) shipId = 'vanguard';
  app.screenState.hangarShip = shipId;
  const tab = app.screenState.hangarTab ?? 'fleet';
  app.screenState.hangarTab = tab;
  const ownedShip = profile.ownsShip(shipId);
  const ship = SHIPS[shipId];
  const st = profile.data.fleet.ships[shipId];
  const stats = previewStats(profile, shipId);
  const fire = primaryFireView(shipId, stats.spec);
  const paintId = ownedShip ? st.paint : 'stock';

  const wrap = ce('div', 'screen-wrap hangar-wrap');
  const head = ce('div', 'screen-head');
  const titleCol = ce('div', '');
  titleCol.append(ce('h1', 'screen-title', 'Hangar'));
  head.append(titleCol);
  const headStats = ce('div', 'head-stats');
  if (profile.data.fleet.shipChoices) headStats.append(ce('div', 'stat-chip', `BANKED CHOICES ${profile.data.fleet.shipChoices}`));
  headStats.append(ce('div', 'stat-chip', `OWNED ${owned.length}/${SHIP_ORDER.length}`));
  head.append(headStats);
  wrap.append(head);
  if (testing) {
    const note = ce('div', 'notice-banner mint');
    note.textContent = 'Test unlocks active · Temporary loadouts are available.';
    wrap.append(note);
  }

  if (p.returnTo === 'career' && p.missionId) {
    const m = MISSIONS.find((x) => x.id === p.missionId);
    const note = ce('div', 'notice-banner cyan');
    note.textContent = `Opened from briefing${m ? ` ${m.id} ${m.name}` : ''} — your selected ship, refits and paint apply when you return.`;
    wrap.append(note);
  }

  const tabs = ce('div', 'tab-row');
  (Object.keys(TAB_LABEL) as HangarTab[]).forEach((t) => {
    const b = btn(TAB_LABEL[t].toUpperCase(), `tab-btn ${t === tab ? 'active' : ''}`, () => {
      app.screenState.hangarTab = t;
      app.refresh(`hangar-tab-${t}`);
    }, { focusKey: `hangar-tab-${t}` });
    b.setAttribute('aria-pressed', String(t === tab));
    tabs.append(b);
  });
  wrap.append(tabs);

  const layout = ce('div', 'hangar-layout');
  // Roster
  const roster = ce('div', 'ship-roster panel-lite');
  for (const id of SHIP_ORDER) {
    const def = SHIPS[id];
    const isOwned = profile.ownsShip(id);
    const isSel = id === shipId;
    const card = ce('button', 'ship-card');
    card.type = 'button';
    card.dataset.focusKey = `hangar-ship-${id}`;
    card.classList.toggle('selected', isSel);
    card.classList.toggle('locked', !isOwned);
    card.classList.toggle('equipped', profile.data.fleet.selectedShip === id);
    const col = profile.paintColors(id, profile.data.fleet.ships[id].paint);
    card.setAttribute('aria-pressed', String(isSel));
    card.append(portrait(app.textures.ships[id], isOwned ? col.primary : 0x98aac1, 46));
    const txt = ce('div', 'ship-card-text');
    txt.append(ce('div', 'ship-card-name', def.name));
    txt.append(ce('div', 'ship-card-role', def.role));
    const offer = SHIP_OFFERS.find((o) => o.ship === id);
    const status = testing && !owned.includes(id) ? 'TEST LOAN' : 'OWNED';
    const tag = ce('div', 'ship-card-tag', isOwned
      ? (profile.data.fleet.selectedShip === id ? 'EQUIPPED' : status)
      : `${offer!.mission} · ${offer!.price} CR`);
    txt.append(tag);
    card.append(txt);
    card.addEventListener('click', () => {
      app.screenState.hangarShip = id;
      app.refresh(`hangar-ship-${id}`);
    });
    roster.append(card);
  }
  layout.append(roster);

  // Preview + stats
  const center = ce('div', 'hangar-center');
  const previewStage = ce('div', 'preview-stage hangar-preview js-preview-stage');
  const demoBadge = ce('div', 'ability-demo-badge');
  const keys = profile.data.settings.bindings;
  demoBadge.append(ce('span', 'demo-key', keyLabel(keys.skill)), ce('span', 'demo-text', ship.skillName));
  previewStage.append(demoBadge);
  center.append(previewStage);
  app.setPreview(shipId, paintId, previewStage, { locked: !ownedShip, demo: true });

  const detail = ce('div', 'hangar-detail panel-lite');
  const top = ce('div', 'hangar-detail-head');
  top.append(ce('h2', 'side-title', ship.name));
  top.append(ce('div', 'side-sub', `${ship.role} · ${ship.primaryName} · ${ship.skillName}`));
  detail.append(top);
  detail.append(ce('p', 'card-text', ship.blurb));
  const specs = ce('details', 'menu-details');
  specs.append(ce('summary', '', 'Performance & firing pattern'));
  const statGrid = ce('div', 'stat-grid');
  const addStat = (k: string, v: string): void => {
    const row = ce('div', 'stat-box');
    row.append(ce('span', '', k), ce('b', '', v));
    statGrid.append(row);
  };
  addStat('HULL', String(Math.round(stats.hull)));
  addStat('SPEED', `${Math.round(stats.speed)} u/s`);
  addStat('DASH RECOVERY', `${stats.dashCd.toFixed(2)} s`);
  addStat('AIMED VOLLEYS', `${fire.volleysPerSecond.toFixed(2)}/s`);
  addStat('PROJECTILES', shipId === 'kestrel' ? '2–3/volley' : `${fire.projectilesPerVolley}/volley`);
  addStat('RHYTHM', fire.rhythm);
  addStat('SKILL RECOVERY', `${stats.skillCooldown.toFixed(1)} s`);
  addStat('SHARD CHARGE', `×${stats.shardCharge.toFixed(2)}`);
  specs.append(statGrid, ce('p', 'card-note', fire.summary));
  detail.append(specs);
  const abilities = ce('div', 'ability-list');
  const line = (tag: string, name: string, desc: string): void => {
    const row = ce('div', 'ability-line');
    row.append(ce('span', 'ability-tag', tag), ce('span', '', `${name} — ${desc}`));
    abilities.append(row);
  };
  line('PRIMARY', ship.primaryName, ship.primaryDesc);
  line('PASSIVE', ship.passiveName, ship.passiveDesc);
  line('SKILL', ship.skillName, ship.skillDesc);
  line('CORE', ship.coreName, ship.coreDesc);
  line('ULTIMATE', ship.ultName, ship.ultDesc);
  line('DASH', 'Phase Dash', 'Universal impact attack: destroys small hulls on contact and deals 14 damage to tanks and bosses.');
  const kit = ce('details', 'menu-details');
  kit.append(ce('summary', '', 'Weapons & abilities'), abilities);
  detail.append(kit);
  const specWrap = ce('div', 'spec-preview');
  specWrap.append(ce('div', 'brief-head', `SPECIALIZATIONS ${profile.specUnlocked(shipId) ? '· UNLOCKED' : '· LOCKED (3 PURCHASED RANKS)'}`));
  for (const sp of ship.specs) {
    const row = ce('div', 'spec-option');
    row.append(ce('b', '', sp.name), ce('span', '', `${sp.benefit} · ${sp.downside}`));
    specWrap.append(row);
  }
  const mastery = ce(
    'div',
    'card-note',
    `Mastery: ${st.masteryClears.length}/3 different Career clears for the trail · ${st.masteryBossKills.length}/3 different Career bosses for the livery`,
  );
  const progress = ce('details', 'menu-details');
  progress.append(ce('summary', '', 'Specializations & mastery'), specWrap, mastery);
  detail.append(progress);
  layout.append(center);

  // Tab content
  const content = ce('div', 'hangar-tab-content panel-lite');
  layout.append(content, detail);
  wrap.append(layout);
  root.append(wrap);

  if (tab === 'fleet') renderFleetTab(app, content, shipId, ownedShip);
  else if (tab === 'refit') renderRefitTab(app, content, shipId, ownedShip);
  else if (tab === 'paint') renderPaintTab(app, content, shipId, ownedShip);
  else renderTestTab(app, content, shipId, ownedShip, paintId);
}

function renderFleetTab(app: App, content: HTMLElement, shipId: ShipId, ownedShip: boolean): void {
  const profile = app.profile;
  const ship = SHIPS[shipId];
  content.append(ce('div', 'kicker', `// FLEET · ${ship.name}`));
  if (ownedShip) {
    const selected = profile.data.fleet.selectedShip === shipId;
    content.append(ce('h3', 'content-title', selected ? 'CURRENTLY EQUIPPED' : 'OWNED HULL'));
    content.append(ce('p', 'card-text', `${shipSummary(profile, shipId)}`));
    const select = btn(
      selected ? 'EQUIPPED' : 'SELECT FOR FLIGHT',
      'primary-btn',
      () => {
        profile.selectShip(shipId);
        app.showToast(`${ship.name} selected`, 'cyan', 1200);
        app.refresh(`hangar-select-${shipId}`);
      },
      { focusKey: `hangar-select-${shipId}`, disabled: selected },
    );
    content.append(select);
    content.append(btn('TEST FLIGHT', 'ghost-btn', () => openTestFlight(app, shipId, ownedShip), { focusKey: 'hangar-test-shortcut' }));
  } else {
    const offer = SHIP_OFFERS.find((o) => o.ship === shipId)!;
    const cleared = !!profile.data.career.missions[offer.mission]?.cleared;
    const shortfall = offer.price - profile.data.economy.credits;
    const available = cleared && shortfall <= 0;
    content.append(ce('h3', 'content-title', available ? 'AVAILABLE TO BUY' : 'LOCKED HULL'));
    content.append(ce('p', 'card-text', `Clear ${offer.mission} and spend ${offer.price} CR to own ${ship.name} permanently. Test flights are free.`));
    if (shortfall > 0) content.append(ce('p', 'card-note', `${shortfall} more CR needed.`));
    if (!cleared) {
      content.append(btn(`VIEW MISSION ${offer.mission}`, 'ghost-btn',
        () => app.go('career', { missionId: offer.mission }), { focusKey: 'hangar-required-mission' }));
    }
    const purchase = (choice: boolean): void => {
      const res = choice ? profile.unlockShipWithChoice(shipId) : profile.buyShip(shipId);
      if (res.ok) {
        app.showToast(`${ship.name} unlocked`, 'mint', 1500);
        app.refresh(`hangar-ship-${shipId}`);
      } else {
        app.showToast(res.reason ?? 'Cannot unlock', 'pink', 1400);
      }
    };
    content.append(btn(`BUY ${ship.name} · ${offer.price} CR`, 'primary-btn', () => purchase(false),
      { focusKey: 'hangar-unlock', disabled: !available || profile.isReadOnly }));
    if (profile.data.fleet.shipChoices > 0) {
      content.append(btn('USE 1 BANKED SHIP CHOICE INSTEAD', 'ghost-btn', () => purchase(true),
        { focusKey: 'hangar-banked-choice', disabled: profile.isReadOnly }));
    }
    const milestones = ce('div', 'milestone-list');
    for (const o of SHIP_OFFERS) {
      const owned = profile.data.fleet.ownedShips.includes(o.ship);
      const done = owned || !!profile.data.career.missions[o.mission]?.cleared;
      const row = ce('div', `milestone-row ${done ? 'done' : ''}`);
      row.append(ce('span', '', o.mission), ce('span', '', `${SHIPS[o.ship].name} · ${owned ? 'Owned' : `${o.price} CR`}`));
      milestones.append(row);
    }
    const prices = ce('details', 'menu-details');
    prices.append(ce('summary', '', 'All ship prices'), milestones);
    content.append(btn('TEST FLIGHT (LOAN)', 'ghost-btn', () => openTestFlight(app, shipId, ownedShip), { focusKey: 'hangar-test-shortcut' }));
    content.append(prices);
  }
}

function openTestFlight(app: App, shipId: ShipId, ownedShip: boolean): void {
  const st = app.profile.data.fleet.ships[shipId];
  const refit = app.profile.effectiveRefit(shipId);
  const paint = ownedShip ? st.paint : 'stock';
  const spec = ownedShip && app.profile.specUnlocked(shipId) ? st.spec : null;
  app.startFlight({ mode: 'freestyle', testFlight: { ship: shipId, paint, refit, spec } });
}

function renderRefitTab(app: App, content: HTMLElement, shipId: ShipId, ownedShip: boolean): void {
  const profile = app.profile;
  const ship = SHIPS[shipId];
  const st = profile.data.fleet.ships[shipId];
  content.append(ce('div', 'kicker', `// REFIT · ${ship.name}`));
  content.append(ce('div', 'content-credit', `CREDITS ${profile.data.economy.credits} · PURCHASED RANKS ${profile.purchasedRanks(shipId)}/6`));
  if (!ownedShip) {
    content.append(ce('div', 'notice-banner warn', 'Unlock this hull first to purchase refits. Freestyle borrows any refit in the sandbox.'));
    return;
  }
  content.append(
    ce(
      'p',
      'card-text',
      'Refits apply in Career and Evolved. Switch purchased ranks for free.',
    ),
  );
  const testing = profile.data.settings.unlockAll;
  for (const track of REFIT_TRACKS) {
    const tr = profile.data.fleet.ships[shipId].refits[track.id];
    const ownedRank = testing ? 2 : tr.owned;
    const equippedRank = testing ? 2 : tr.equipped;
    const row = ce('div', 'refit-row');
    const left = ce('div', 'refit-info');
    left.append(ce('div', 'refit-name', track.name));
    left.append(ce('div', 'brief-text dim', `${track.desc} · ${track.ranks[0]} / ${track.ranks[1]}`));
    left.append(ce('div', 'brief-text', `Owned ${ownedRank}/2 · Equipped ${equippedRank}${testing ? ' · TEST OVERRIDE' : ''}`));
    const actions = ce('div', 'refit-actions');
    if (testing) {
      actions.append(ce('div', 'card-note mint', 'TEST UNLOCK — RANK II EQUIPPED'));
      row.append(left, actions);
      content.append(row);
      continue;
    }
    const equipRow = ce('div', 'equip-row');
    equipRow.append(ce('span', 'hud-caption', 'EQUIP'));
    for (let r = 0; r <= tr.owned; r++) {
      const b = btn(r === 0 ? 'STOCK' : r === 1 ? 'I' : 'II', `rank-btn ${tr.equipped === r ? 'active' : ''}`, () => {
        profile.equipRefit(shipId, track.id, r);
        app.refresh(`refit-equip-${track.id}-${r}`);
      }, { focusKey: `refit-equip-${track.id}-${r}` });
      equipRow.append(b);
    }
    actions.append(equipRow);
    if (tr.owned < 2) {
      const cost = REFIT_COST[tr.owned];
      const can = profile.data.economy.credits >= cost;
      const buy = btn(
        `BUY RANK ${tr.owned === 0 ? 'I' : 'II'} · ${cost} CR`,
        'primary-btn small-btn',
        () => {
          const res = profile.buyRefit(shipId, track.id as RefitTrack);
          if (res.ok) app.refresh(`refit-buy-${track.id}`);
          else app.showToast(res.reason ?? 'Cannot buy', 'pink', 1400);
        },
        { disabled: !can, focusKey: `refit-buy-${track.id}` },
      );
      actions.append(buy);
      if (!can) actions.append(ce('div', 'card-note', `Need ${cost} Credits`));
    } else {
      actions.append(ce('div', 'card-note mint', 'MAX RANK OWNED'));
    }
    row.append(left, actions);
    content.append(row);
  }

  // Specialty
  const unlocked = profile.specUnlocked(shipId);
  content.append(ce('div', 'brief-head', 'SPECIALIZATION · ONE ACTIVE, OR STOCK'));
  if (!unlocked) {
    content.append(ce('p', 'card-note', `Buy three refit ranks to specialize · ${profile.purchasedRanks(shipId)}/3`));
  }
  const specRow = ce('div', 'spec-row');
  const stockBtn = btn('STOCK', `spec-btn ${st.spec === null ? 'active' : ''}`, () => {
    profile.setSpecialization(shipId, null);
    app.refresh('refit-spec-stock');
  }, { disabled: !unlocked, focusKey: 'refit-spec-stock' });
  specRow.append(stockBtn);
  ship.specs.forEach((sp) => {
    const slot = sp.slot as 'a' | 'b';
    const b = btn('', `spec-btn ${st.spec === slot ? 'active' : ''}`, () => {
      profile.setSpecialization(shipId, slot);
      app.refresh(`refit-spec-${slot}`);
    }, { disabled: !unlocked, focusKey: `refit-spec-${slot}` });
    const desc = ce('div', 'spec-desc');
    desc.append(ce('b', '', sp.name));
    desc.append(ce('span', 'mint', sp.benefit));
    desc.append(ce('span', 'amber', sp.downside));
    b.append(desc);
    specRow.append(b);
  });
  content.append(specRow);
  content.append(ce('p', 'card-note', 'Removing ranks never revokes ownership or the specialization unlock. Equipping or disabling is free.'));
}

function renderPaintTab(app: App, content: HTMLElement, shipId: ShipId, ownedShip: boolean): void {
  const profile = app.profile;
  const ship = SHIPS[shipId];
  const current = ownedShip ? profile.data.fleet.ships[shipId].paint : 'stock';
  content.append(ce('div', 'kicker', `// PAINT · ${ship.name}`));
  content.append(ce('p', 'card-text', 'Cosmetic only. Paint never changes hitboxes or hostile colors.'));
  const grid = ce('div', 'paint-grid');
  for (const p of PAINTS.filter((x) => x.scope === 'any' || x.ship === shipId)) {
    const unlocked = profile.isPaintUnlocked(p.id);
    const colors = profile.paintColors(shipId, p.id);
    const card = ce('div', `paint-card ${current === p.id ? 'selected' : ''} ${unlocked ? '' : 'locked'}`);
    const swatch = ce('div', 'paint-swatch');
    swatch.style.background = `linear-gradient(135deg, ${hexCss(colors.primary)}, ${hexCss(colors.accent)})`;
    card.append(swatch);
    const body = ce('div', 'paint-body');
    body.append(ce('div', 'paint-name', p.name));
    body.append(ce('div', 'brief-text dim', p.desc));
    body.append(ce('div', `brief-note ${unlocked ? '' : 'warn'}`, unlocked ? 'Unlocked' : p.requirement));
    if (unlocked) {
      const equip = btn(current === p.id ? 'EQUIPPED' : 'EQUIP', 'primary-btn small-btn', () => {
        if (profile.equipPaint(shipId, p.id)) {
          app.refresh(`paint-equip-${p.id}`);
        } else {
          app.showToast('Paint not available for this hull', 'pink', 1300);
        }
      }, { disabled: current === p.id || !ownedShip, focusKey: `paint-equip-${p.id}` });
      body.append(equip);
      if (!ownedShip) body.append(ce('div', 'card-note', 'Unlock hull to equip'));
    }
    card.append(body);
    grid.append(card);
  }
  content.append(grid);
}

function renderTestTab(app: App, content: HTMLElement, shipId: ShipId, ownedShip: boolean, paintId: string): void {
  const profile = app.profile;
  const ship = SHIPS[shipId];
  const refit = profile.effectiveRefit(shipId);
  content.append(ce('div', 'kicker', `// TEST FLIGHT · ${ship.name}`));
  content.append(ce('h3', 'content-title', 'TRY BEFORE YOU COMMIT'));
  content.append(
    ce(
      'p',
      'card-text',
      'Try this loadout in the Target Range. Your equipped ship, credits and records stay unchanged.',
    ),
  );
  const kv = ce('div', 'card-kv');
  kv.append(ce('span', '', 'BORROWED'), ce('b', '', `${ship.name} · paint ${paintId} · refit ${refit.join('/')}`));
  content.append(kv);
  content.append(ce('p', 'card-note', 'Target Range: stationary dummy, incoming damage off, sustained DPS / hits / time-to-kill readout. [R] resets counters.'));
  content.append(
    btn('START TEST FLIGHT', 'primary-btn', () => openTestFlight(app, shipId, ownedShip), { focusKey: 'test-flight-start' }),
  );
}
