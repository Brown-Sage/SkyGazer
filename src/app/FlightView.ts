import type { AudioEngine } from '../audio';
import type { Input } from '../input';
import type { ProfileService } from '../profile/profile';
import { SHIPS } from '../content/ships';
import { keyLabel } from '../content/controls';
import type { DraftOptionView, LaunchSnapshot } from '../run/types';
import type { Run, FrameInput, RunEvent, GateView } from '../run/engine';
import type { FlightRequest } from '../run/planner';
import { ce, clear, btn, fmt, fmtTime } from './dom';
import type { App } from './App';

interface HudRefs {
  root: HTMLElement;
  [key: string]: unknown;
}

const setText = (el: HTMLElement | null | undefined, text: string): void => {
  if (el && el.textContent !== text) el.textContent = text;
};
const setScale = (el: HTMLElement | null | undefined, v: number): void => {
  if (!el) return;
  const t = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`;
  if (el.style.transform !== t) el.style.transform = t;
};
const setHidden = (el: HTMLElement | null | undefined, hidden: boolean): void => {
  if (!el) return;
  if (el.classList.contains('hidden') !== hidden) el.classList.toggle('hidden', hidden);
};
const setCls = (el: HTMLElement | null | undefined, cls: string, on: boolean): void => {
  if (!el) return;
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
};

export class FlightView {
  readonly run: Run;
  readonly snapshot: LaunchSnapshot;
  readonly request: FlightRequest;
  paused = false;

  private hudRoot: HTMLElement;
  private overlaysRoot: HTMLElement;
  private pauseOverlay: HTMLElement | null = null;
  private draftOverlay: HTMLElement | null = null;
  private gateOverlay: HTMLElement | null = null;
  private draftSig = '';
  private gateSig = '';
  private prevFireDown = false;
  private requireFreshFire = false;
  private lastPressure = -1;
  private lastBannerKind = 'normal';
  private hudRefs: Record<string, unknown> = {};
  private disposed = false;

  constructor(
    private readonly app: App,
    run: Run,
    snapshot: LaunchSnapshot,
    request: FlightRequest,
  ) {
    this.run = run;
    this.snapshot = snapshot;
    this.request = request;
    this.hudRoot = app.hudRoot;
    this.overlaysRoot = app.overlaysRoot;
    this.buildHud();
    this.layout();
    this.app.audio.startMusic('battle');
    this.app.audio.setPressure(0);
    this.updateCursor();
    this.updateHud();
  }

  get input(): Input {
    return this.app.input;
  }

  get audio(): AudioEngine {
    return this.app.audio;
  }

  get profile(): ProfileService {
    return this.app.profile;
  }

  layout(): void {
    this.run.layout(window.innerWidth, window.innerHeight);
  }

  // -------------------------------------------------------------------------
  // HUD construction
  // -------------------------------------------------------------------------

  private buildHud(): void {
    clear(this.hudRoot);
    this.hudRefs = {};
    this.hudRoot.classList.remove('critical');
    this.hudRoot.classList.remove('hidden');
    if (this.run.isClassic) this.buildClassicHud();
    else this.buildNewHud();
  }

  private buildClassicHud(): void {
    const root = ce('div', 'fhud classic-hud');
    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-left">
          <div class="stat-label">SCORE</div>
          <div class="stat-value" data-k="score">0</div>
          <div class="combo" data-k="combo">
            <span data-k="comboVal">x1</span>
            <div class="combo-bar"><div data-k="comboFill"></div></div>
          </div>
        </div>
        <div class="hud-center">
          <div class="wave-chip"><span class="wave-label" data-k="waveLabel">WAVE</span> <span data-k="waveVal">01</span></div>
          <div class="boss-bar hidden" data-k="bossBar">
            <div class="boss-name"><span data-k="bossName">WARDEN</span><span data-k="bossPct">100%</span></div>
            <div class="boss-track"><div class="boss-fill" data-k="bossFill"></div></div>
          </div>
        </div>
        <div class="hud-right">
          <button class="icon-btn ui-clickable" data-k="pauseBtn" title="Pause (Esc / P)" aria-label="Pause">II</button>
        </div>
      </div>
      <div class="hud-bottom">
        <div class="hud-bottom-left">
          <div class="hud-caption">HULL</div>
          <div class="hp-pips" data-k="hpHolder"></div>
          <div class="dash-meter" data-k="dashMeter">
            <span class="hud-caption">DASH</span>
            <div class="bar dash-bar"><div class="bar-fill dash-fill" data-k="dashFill"></div></div>
          </div>
        </div>
        <div class="hud-bottom-right" data-k="novaPanel">
          <div class="nova-head">
            <span class="hud-caption" data-k="novaLabel">NOVA</span>
            <span class="nova-key" data-k="novaKey">[E]</span>
          </div>
          <div class="bar nova-bar"><div class="bar-fill nova-fill" data-k="novaFill"></div></div>
        </div>
      </div>
    `;
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => {
      if (el.dataset.k) this.hudRefs[el.dataset.k] = el;
    });
    this.hudRefs.root = root;
    this.hudRoot.append(root);
    const pauseBtn = this.hudRefs.pauseBtn as HTMLButtonElement;
    pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.app.setPaused(true);
    });
    // Clicking canvas in flight should not interrupt; body cursor handled.
    this.hudRefs.hudKind = 'classic';
  }

  private buildNewHud(): void {
    const root = ce('div', 'fhud new-hud');
    root.innerHTML = `
      <div class="fhud-top">
        <div class="fhud-left">
          <div class="fhud-label">HULL</div>
          <div class="hp-row">
            <div class="hp-pips" data-k="hpHolder"></div>
            <span class="plating-chip hidden" data-k="plating">PLATING READY</span>
          </div>
          <div class="core-chip hidden" data-k="coreChip">
            <div class="core-ring" data-k="coreRing"><span data-k="coreSec">8</span></div>
            <div>
              <div class="core-name" data-k="coreName">CORE</div>
              <div class="core-sub">SIGNATURE CORE</div>
            </div>
          </div>
          <div class="invuln-chip hidden" data-k="invuln">HULL DAMAGE OFF</div>
        </div>
        <div class="fhud-center">
          <div class="objective-box">
            <div class="objective-head">
              <span class="objective-title" data-k="objTitle"></span>
              <span class="objective-timer" data-k="objTimer"></span>
            </div>
            <div class="objective-detail" data-k="objDetail"></div>
            <div class="obj-bar"><div class="obj-fill" data-k="objFill"></div></div>
            <div class="relay-row hidden" data-k="relayRow">
              <span class="relay-label">RELAY</span>
              <div class="relay-pips" data-k="relayPips"></div>
            </div>
          </div>
          <div class="boss-bars" data-k="bossBars"></div>
        </div>
        <div class="fhud-right">
          <div class="score-box">
            <div class="fhud-label">SCORE</div>
            <div class="score-value" data-k="score">0</div>
            <div class="combo" data-k="combo">
              <span data-k="comboVal">x1</span>
              <div class="combo-bar"><div data-k="comboFill"></div></div>
            </div>
          </div>
          <button class="icon-btn ui-clickable" data-k="pauseBtn" title="Pause (Esc / P)" aria-label="Pause">II</button>
        </div>
      </div>
      <div class="fhud-bottom">
        <div class="ability-slots">
          <div class="slot" data-k="dashSlot">
            <div class="slot-key" data-k="dashKey">SHIFT</div>
            <div class="slot-name">DASH</div>
            <div class="slot-bar"><i data-k="dashFill"></i></div>
          </div>
          <div class="slot" data-k="skillSlot">
            <div class="slot-key" data-k="skillKey">Q</div>
            <div class="slot-name" data-k="skillName">SKILL</div>
            <div class="slot-cd" data-k="skillCd"></div>
            <div class="slot-bar"><i data-k="skillFill"></i></div>
          </div>
          <div class="slot" data-k="ultSlot">
            <div class="slot-key" data-k="ultKey">E</div>
            <div class="slot-name" data-k="ultName">ULT</div>
            <div class="slot-ready hidden" data-k="ultReady">READY</div>
            <div class="slot-bar"><i data-k="ultFill"></i></div>
          </div>
        </div>
        <div class="range-readout hidden" data-k="rangeReadout">
          <span data-k="rangeText"></span>
          <button class="range-reset ui-clickable" data-k="rangeReset" type="button">[R] RESET</button>
        </div>
        <div class="hint-bar hidden" data-k="hintBar">
          <span data-k="hintText"></span>
          <button class="hint-skip" data-k="hintSkip" type="button">SKIP HINTS</button>
        </div>
      </div>
    `;
    root.querySelectorAll<HTMLElement>('[data-k]').forEach((el) => {
      if (el.dataset.k) this.hudRefs[el.dataset.k] = el;
    });
    this.hudRefs.root = root;
    this.hudRoot.append(root);
    const binds = this.profile.data.settings.bindings;
    setText(this.hudRefs.dashKey as HTMLElement, keyLabel(binds.dash));
    setText(this.hudRefs.skillKey as HTMLElement, keyLabel(binds.skill));
    setText(this.hudRefs.ultKey as HTMLElement, keyLabel(binds.ult));
    const pauseBtn = this.hudRefs.pauseBtn as HTMLButtonElement;
    pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.app.setPaused(true);
    });
    const hintSkip = this.hudRefs.hintSkip as HTMLButtonElement;
    hintSkip.addEventListener('click', (e) => {
      e.stopPropagation();
      this.run.skipHints();
      this.app.input.clearHeld();
    });
    const rangeReset = this.hudRefs.rangeReset as HTMLButtonElement | undefined;
    rangeReset?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.run.resetRange();
      this.app.showToast('RANGE COUNTERS RESET', 'cyan', 1200);
    });
    this.hudRefs.hudKind = 'new';
  }

  // -------------------------------------------------------------------------
  // Tick
  // -------------------------------------------------------------------------

  tick(rawDeltaMS: number): void {
    if (this.disposed) return;
    if (this.paused) return;
    const run = this.run;
    if (run.phase === 'ended' && run.finalFacts) {
      this.app.onFlightEnded(this);
      return;
    }

    const input = this.input;
    const rect = this.app.canvas.getBoundingClientRect();
    const mx = input.mouse.x - rect.left;
    const my = input.mouse.y - rect.top;
    const move = input.getMoveVector();
    const rawFire = input.mouse.down || input.actionDown('fire');
    if (this.requireFreshFire && !rawFire) this.requireFreshFire = false;
    const fireDown = this.requireFreshFire ? false : rawFire;
    const firePressed = fireDown && !this.prevFireDown;
    const dashPressed = input.actionPressed('dash') || input.wasRightClicked();
    const skillPressed = input.actionPressed('skill');
    const ultPressed = input.actionPressed('ult');
    const secondaryUltPressed = input.wasPressed('KeyQ');
    this.prevFireDown = fireDown;

    const frameInput: FrameInput = {
      mx,
      my,
      moveX: move.x,
      moveY: move.y,
      fireDown,
      firePressed,
      dashPressed,
      skillPressed,
      ultPressed,
      secondaryUltPressed,
    };

    if (this.snapshot.scenario === 'range' && input.wasPressed('KeyR')) {
      run.resetRange();
      this.app.showToast('RANGE COUNTERS RESET', 'cyan', 1200);
    }

    run.frame(rawDeltaMS, frameInput);
    input.endFrame();
    this.processEvents();
    this.updatePressure();
    this.updateHud();
    this.updateOverlays();

    if (run.phase === 'ended' && run.finalFacts) {
      this.app.onFlightEnded(this);
    }
  }

  private processEvents(): void {
    const evs = this.run.events;
    if (evs.length === 0) return;
    for (const ev of evs) this.handleEvent(ev);
    evs.length = 0;
  }

  private handleEvent(ev: RunEvent): void {
    if (ev.type === 'toast') {
      const tone = ev.tone ?? 'cyan';
      this.app.showToast(ev.text ?? '', tone, ev.ms ?? 1600);
    } else if (ev.type === 'banner') {
      const kind = ev.kind === 'boss' ? 'boss' : 'normal';
      this.app.showBanner(ev.main ?? '', ev.sub ?? '', kind);
    } else if (ev.type === 'flash') {
      const fk = ev.kind === 'nova' || ev.kind === 'heal' ? ev.kind : 'hurt';
      this.app.flash(fk);
    }
  }

  private updatePressure(): void {
    let pressure = 0;
    if (!this.run.isClassic) {
      const hud = this.run.hud;
      if (hud.bosses.length > 0) pressure = 2;
      else if (hud.combo >= 3 || hud.wave >= 3) pressure = 1;
      if (hud.augments.length > 0) pressure = Math.max(pressure, 1);
    }
    if (pressure !== this.lastPressure) {
      this.lastPressure = pressure;
      this.audio.setPressure(pressure);
    }
  }

  // -------------------------------------------------------------------------
  // HUD update
  // -------------------------------------------------------------------------

  private setPips(holder: HTMLElement, count: number, active: number, low: boolean): void {
    if (holder.children.length !== count) {
      clear(holder);
      for (let i = 0; i < count; i++) holder.append(ce('div', 'pip'));
    }
    for (let i = 0; i < count; i++) {
      const pip = holder.children[i] as HTMLElement;
      const on = i < active;
      setCls(pip, 'active', on);
      setCls(pip, 'low', on && low);
    }
  }

  private updateHud(): void {
    const h = this.run.hud;
    const r = this.hudRefs;
    const kind = r.hudKind as string;

    if (kind === 'classic') {
      setText(r.score as HTMLElement, fmt(h.score));
      setText(r.waveVal as HTMLElement, String(h.wave).padStart(2, '0'));
      setText(r.comboVal as HTMLElement, `x${h.combo}`);
      setCls(r.combo as HTMLElement, 'active', h.combo > 1);
      setScale(r.comboFill as HTMLElement, h.comboRatio);
      this.setPips(r.hpHolder as HTMLElement, h.maxHp, h.hp, h.hp <= 2);
      setScale(r.dashFill as HTMLElement, h.dashRatio);
      setCls(r.dashMeter as HTMLElement, 'cooling', h.dashRatio < 1);
      setScale(r.novaFill as HTMLElement, h.nova / 100);
      const ready = h.nova >= 100;
      setCls(r.novaPanel as HTMLElement, 'ready', ready);
      setText(r.novaLabel as HTMLElement, ready ? 'NOVA READY' : 'NOVA');
      setText(r.novaKey as HTMLElement, ready ? '[E] FIRE' : '[E]');
      const boss = h.bosses[0];
      setHidden(r.bossBar as HTMLElement, !boss);
      if (boss) {
        setText(r.bossName as HTMLElement, boss.name);
        const pct = Math.max(0, Math.ceil((boss.hp / Math.max(1, boss.maxHp)) * 100));
        setText(r.bossPct as HTMLElement, `${pct}%`);
        setScale(r.bossFill as HTMLElement, boss.hp / Math.max(1, boss.maxHp));
        setCls(r.bossBar as HTMLElement, 'enraged', boss.enraged);
      }
      return;
    }

    // New HUD.
    setText(r.score as HTMLElement, fmt(h.score));
    setText(r.comboVal as HTMLElement, `x${h.combo}`);
    setCls(r.combo as HTMLElement, 'active', h.combo > 1);
    setScale(r.comboFill as HTMLElement, h.comboRatio);
    this.setPips(r.hpHolder as HTMLElement, h.maxHp, h.hp, h.hp <= 2);
    setHidden(r.plating as HTMLElement, !h.platingReady);

    // Core chip.
    setHidden(r.coreChip as HTMLElement, !h.coreActive);
    if (h.coreActive) {
      setText(r.coreName as HTMLElement, h.coreName.toUpperCase());
      setText(r.coreSec as HTMLElement, String(Math.max(0, Math.ceil(h.coreTimer))));
      const ratio = Math.max(0, Math.min(1, h.coreTimer / Math.max(0.01, h.coreDuration)));
      const ring = r.coreRing as HTMLElement;
      ring.style.background = `conic-gradient(var(--cyan) ${Math.round(ratio * 360)}deg, rgba(255,255,255,0.12) 0deg)`;
    }
    setHidden(r.invuln as HTMLElement, !h.invulnerable);

    // Objective.
    setText(r.objTitle as HTMLElement, h.objectiveTitle || h.waveLabel);
    setText(r.objDetail as HTMLElement, h.objectiveDetail || `Wave ${h.wave}`);
    setText(r.objTimer as HTMLElement, h.objectiveTimer);
    setScale(r.objFill as HTMLElement, h.objectiveProgress);
    setHidden(r.relayRow as HTMLElement, !h.relayVisible);
    if (h.relayVisible) {
      const holder = r.relayPips as HTMLElement;
      if (holder.children.length !== h.relayMax) {
        clear(holder);
        for (let i = 0; i < h.relayMax; i++) holder.append(ce('span', 'relay-pip'));
      }
      for (let i = 0; i < h.relayMax; i++) {
        const pip = holder.children[i] as HTMLElement;
        setCls(pip, 'on', i < h.relayHp);
      }
    }

    // Boss bars.
    const bars = r.bossBars as HTMLElement;
    if (bars.children.length !== h.bosses.length) {
      clear(bars);
      for (let i = 0; i < h.bosses.length; i++) {
        const bar = ce('div', 'boss-bar');
        bar.innerHTML = `
          <div class="boss-name"><span data-b="name"></span><span data-b="pct"></span></div>
          <div class="boss-track"><div class="boss-fill" data-b="fill"></div></div>
          <div class="boss-tag" data-b="tag"></div>
        `;
        bars.append(bar);
      }
    }
    for (let i = 0; i < h.bosses.length; i++) {
      const b = h.bosses[i];
      const bar = bars.children[i] as HTMLElement;
      const nameEl = bar.querySelector('[data-b="name"]') as HTMLElement;
      const pctEl = bar.querySelector('[data-b="pct"]') as HTMLElement;
      const fillEl = bar.querySelector('[data-b="fill"]') as HTMLElement;
      const tagEl = bar.querySelector('[data-b="tag"]') as HTMLElement;
      const name = b.tag ? `${b.name} · ${b.tag}` : b.name;
      setText(nameEl, b.exposed ? `${name} · EXPOSED` : b.enraged ? `${name} · ENRAGED` : name);
      setText(pctEl, `${Math.max(0, Math.ceil((b.hp / Math.max(1, b.maxHp)) * 100))}%`);
      setScale(fillEl, b.hp / Math.max(1, b.maxHp));
      setCls(bar, 'enraged', b.enraged);
      setCls(bar, 'exposed', b.exposed);
      setText(tagEl, b.tag ?? '');
    }

    // Ability slots.
    setScale(r.dashFill as HTMLElement, h.dashRatio);
    setCls(r.dashSlot as HTMLElement, 'cooling', h.dashRatio < 1);
    setCls(r.dashSlot as HTMLElement, 'ready', h.dashRatio >= 1);
    setCls(this.hudRoot, 'critical', !h.classic && h.hp === 1 && !h.invulnerable);
    setText(r.skillName as HTMLElement, h.skillName.toUpperCase());
    setScale(r.skillFill as HTMLElement, h.skillRatio);
    setCls(r.skillSlot as HTMLElement, 'ready', h.skillReady && !h.skillActive);
    setCls(r.skillSlot as HTMLElement, 'active', h.skillActive);
    setCls(r.skillSlot as HTMLElement, 'release', h.skillRelease);
    const skillBind = keyLabel(this.profile.data.settings.bindings.skill);
    setText(r.skillKey as HTMLElement, h.skillRelease ? `${skillBind} · RELEASE` : skillBind);
    const cdEl = r.skillCd as HTMLElement;
    if (h.skillActive) setText(cdEl, `${h.skillActiveRemaining.toFixed(1)}s`);
    else if (h.skillReady) setText(cdEl, 'READY');
    else setText(cdEl, `${h.skillCooldown.toFixed(1)}s`);
    setText(r.ultName as HTMLElement, h.ultName.toUpperCase());
    setScale(r.ultFill as HTMLElement, h.nova / 100);
    setCls(r.ultSlot as HTMLElement, 'ready', h.ultimateReady);
    setHidden(r.ultReady as HTMLElement, !h.ultimateReady);
    if (h.ultimateReady) setText(r.ultReady as HTMLElement, h.nova >= 100 ? 'READY' : 'INFINITE');

    // Hint bar.
    setHidden(r.hintBar as HTMLElement, !h.hint);
    if (h.hint) setText(r.hintText as HTMLElement, h.hint);

    // Range readout.
    const showRange = h.range !== null || this.snapshot.scenario === 'range';
    setHidden(r.rangeReadout as HTMLElement, !showRange);
    if (showRange && h.range) {
      const ttk = h.range.ttk !== null ? `${h.range.ttk.toFixed(1)} s` : '—';
      setText(r.rangeText as HTMLElement, `DPS ${h.range.dps.toFixed(1)} · HITS ${h.range.hits} · TTK ${ttk}`);
    }
  }

  // -------------------------------------------------------------------------
  // Overlays (draft / gate / pause)
  // -------------------------------------------------------------------------

  private updateOverlays(): void {
    const h = this.run.hud;
    if (h.draft) {
      const sig = h.draft.map((o) => `${o.kind}:${o.id}:${o.count ?? 0}`).join('|');
      if (sig !== this.draftSig) {
        this.draftSig = sig;
        this.showDraft(h.draft);
      }
    } else if (this.draftOverlay) {
      this.draftOverlay.remove();
      this.draftOverlay = null;
      this.draftSig = '';
    }

    if (h.gate) {
      const sig = `${h.gate.index}:${h.gate.splits.length}`;
      if (sig !== this.gateSig) {
        this.gateSig = sig;
        this.showGate(h.gate);
      }
    } else if (this.gateOverlay) {
      this.gateOverlay.remove();
      this.gateOverlay = null;
      this.gateSig = '';
    }
    this.updateCursor();
  }

  private showDraft(options: DraftOptionView[]): void {
    if (this.draftOverlay) this.draftOverlay.remove();
    const overlay = ce('section', 'overlay flight-modal');
    const panel = ce('div', 'panel draft-panel');
    panel.append(ce('div', 'kicker', '// BUILD DRAFT'));
    panel.append(ce('h2', 'overlay-title', 'CHOOSE AN AUGMENT'));
    panel.append(ce('p', 'panel-sub', 'Run-only. Ends with this flight — even on retry.'));
    const grid = ce('div', 'draft-grid');
    options.forEach((opt, idx) => {
      const card = ce('button', 'draft-card');
      card.type = 'button';
      card.innerHTML = `
        <span class="draft-icon">${opt.icon}</span>
        <span class="draft-name"></span>
        <span class="draft-desc"></span>
        <span class="draft-meta"></span>
      `;
      (card.querySelector('.draft-name') as HTMLElement).textContent = opt.name;
      (card.querySelector('.draft-desc') as HTMLElement).textContent = opt.desc;
      const meta =
        opt.kind === 'augment'
          ? `${opt.count ?? 0} / ${opt.cap ?? 1} owned`
          : opt.kind === 'repair'
            ? 'One-time repair'
            : 'One-time charge';
      (card.querySelector('.draft-meta') as HTMLElement).textContent = meta;
      card.addEventListener('click', () => {
        this.run.chooseDraft(idx);
        this.closeDraft();
      });
      grid.append(card);
    });
    panel.append(grid);
    const skip = btn('SKIP DRAFT', 'ghost-btn', () => {
      this.run.chooseDraft(null);
      this.closeDraft();
    });
    panel.append(skip);
    overlay.append(panel);
    this.overlaysRoot.append(overlay);
    this.draftOverlay = overlay;
    this.audio.draft();
    requestAnimationFrame(() => {
      const first = (grid.querySelector('button') as HTMLElement | null) ?? skip;
      first.focus({ preventScroll: true });
    });
    this.updateCursor();
  }

  private closeDraft(): void {
    if (this.draftOverlay) {
      this.draftOverlay.remove();
      this.draftOverlay = null;
    }
    this.draftSig = '';
    this.run.freshInput();
    this.app.input.clearHeld();
    this.updateCursor();
  }

  private showGate(gate: GateView): void {
    if (this.gateOverlay) this.gateOverlay.remove();
    const overlay = ce('section', 'overlay flight-modal');
    const panel = ce('div', 'panel gate-panel');
    panel.append(ce('div', 'kicker', '// GAUNTLET READY GATE'));
    panel.append(ce('h2', 'overlay-title', gate.bossName));
    panel.append(ce('p', 'panel-sub', `${gate.index + 1} / ${gate.total} · ${gate.bossSubtitle}`));
    if (gate.splits.length > 0) {
      const list = ce('div', 'split-list');
      gate.splits.forEach((s, i) => {
        const row = ce('div', 'split-row');
        const name = this.snapshot.bossRush?.bosses[i] ?? `BOSS ${i + 1}`;
        row.append(ce('span', '', name), ce('b', '', fmtTime(s)));
        list.append(row);
      });
      panel.append(list);
    }
    panel.append(ce('p', 'gate-note', 'Untimed ready gate. Combat time starts when you engage. One life.'));
    const engage = btn('ENGAGE', 'primary-btn', () => {
      this.run.continueGate();
      this.closeGate();
    });
    panel.append(engage);
    overlay.append(panel);
    this.overlaysRoot.append(overlay);
    this.gateOverlay = overlay;
    this.gateSig = `${gate.index}:${gate.splits.length}`;
    requestAnimationFrame(() => engage.focus({ preventScroll: true }));
    this.updateCursor();
  }

  private closeGate(): void {
    if (this.gateOverlay) {
      this.gateOverlay.remove();
      this.gateOverlay = null;
    }
    this.gateSig = '';
    this.run.freshInput();
    this.app.input.clearHeld();
    this.updateCursor();
  }

  showPause(): void {
    if (this.pauseOverlay) return;
    const overlay = ce('section', 'overlay flight-modal pause-overlay');
    const panel = ce('div', 'panel pause-panel');
    panel.append(ce('div', 'kicker', '// SYSTEM HOLD'));
    panel.append(ce('h2', 'overlay-title', 'PAUSED'));
    panel.append(ce('p', 'panel-sub', this.snapshot.modeLabel));

    const snap = this.snapshot;
    const ship = SHIPS[snap.shipId];
    const info = ce('div', 'pause-info-grid');
    const left = ce('div', 'pause-col');
    left.append(ce('div', 'pause-heading', 'EQUIPPED'));
    left.append(ce('div', 'pause-line', `${ship.name} — ${ship.primaryName} / ${ship.passiveName}`));
    left.append(ce('div', 'pause-line', `Q · ${ship.skillName}: ${ship.skillDesc}`));
    left.append(ce('div', 'pause-line', `Core · ${ship.coreName}: ${ship.coreDesc}`));
    left.append(ce('div', 'pause-line', `E · ${ship.ultName}: ${ship.ultDesc}`));

    const right = ce('div', 'pause-col');
    right.append(ce('div', 'pause-heading', 'THIS FLIGHT'));
    right.append(ce('div', 'pause-line', `${this.run.hud.objectiveTitle} — ${this.run.hud.objectiveDetail}`));
    const rs = this.run.getRunSummary();
    right.append(
      ce(
        'div',
        'pause-line dim',
        `Score ${fmt(rs.score)} · Kills ${rs.kills} · Best Chain ×${rs.comboMax} · ULTs ${rs.ultsCast} · Time ${fmtTime(rs.activeTime)}`,
      ),
    );
    const featRows = this.run.getMissionFeatProgress();
    for (const f of featRows) {
      right.append(
        ce(
          'div',
          `pause-line ${f.lost ? 'amber' : ''}`,
          `Medal: ${f.label} — ${f.ok ? 'achieved so far' : f.lost ? `LOST: ${f.note}` : `tracking: ${f.note}`}`,
        ),
      );
    }
    const augs = this.run.hud.augments;
    if (augs.length > 0) {
      right.append(
        ce(
          'div',
          'pause-line',
          `Run augments: ${augs.map((a) => `${a.id}${a.count > 1 ? ` ×${a.count}` : ''}`).join(', ')}`,
        ),
      );
    }
    if (snap.mode === 'evolved') {
      right.append(
        ce(
          'div',
          'pause-line amber',
          `Provisional Credits: ${this.run.hud.provisionalCredits} — forfeited on abandon or restart.`,
        ),
      );
    }
    const forfeit = this.forfeitNote();
    if (forfeit) right.append(ce('div', 'pause-line amber', forfeit));
    info.append(left, right);
    panel.append(info);

    const row = ce('div', 'btn-row');
    const resume = btn('RESUME', 'primary-btn', () => this.app.setPaused(false));
    resume.dataset.autofocus = '1';
    row.append(resume);
    row.append(
      btn('RESTART', 'ghost-btn', () => {
        if (this.snapshot.mode === 'evolved' && this.run.hud.provisionalCredits > 0) {
          this.app.confirmDialog(
            `Restarting forfeits ${this.run.hud.provisionalCredits} provisional credits. Continue?`,
            () => this.app.restartFlight(),
            'RESTART',
          );
        } else {
          this.app.restartFlight();
        }
      }),
    );
    row.append(btn('SETTINGS', 'ghost-btn', () => this.app.openSettingsOverlay()));
    if (this.snapshot.isTestFlight) {
      row.append(btn('RETURN TO HANGAR', 'ghost-btn', () => this.app.returnToHangar()));
    } else {
      const mode = this.snapshot.mode;
      const label =
        mode === 'freestyle'
          ? 'EDIT RULES'
          : mode === 'career'
            ? 'RETURN TO BRIEFING'
            : mode === 'daily' || mode === 'bossrush'
              ? 'RETURN TO CHALLENGES'
              : mode === 'evolved' || mode === 'classic'
                ? 'RETURN TO ENDLESS'
                : 'RETURN HOME';
      row.append(
        btn(label, 'ghost-btn danger', () => {
          if (this.snapshot.mode === 'evolved' && this.run.hud.provisionalCredits > 0) {
            this.app.confirmDialog(
              `Abandoning forfeits ${this.run.hud.provisionalCredits} provisional credits. Continue?`,
              () => this.app.abandonFlight(),
              'LEAVE FLIGHT',
            );
          } else {
            this.app.abandonFlight();
          }
        }),
      );
    }
    row.append(
      btn('MAIN MENU', 'ghost-btn danger', () => {
        if (this.snapshot.mode === 'evolved' && this.run.hud.provisionalCredits > 0) {
          this.app.confirmDialog(
            `Leaving for the Main Menu forfeits ${this.run.hud.provisionalCredits} provisional credits. Continue?`,
            () => this.app.abandonFlightToHome(),
            'MAIN MENU',
          );
        } else {
          this.app.abandonFlightToHome();
        }
      }),
    );
    panel.append(row);
    panel.append(ce('p', 'hint', 'Esc or P resumes · Settings from pause keeps this flight suspended'));
    overlay.append(panel);
    this.overlaysRoot.append(overlay);
    this.pauseOverlay = overlay;
    this.updateCursor();
    requestAnimationFrame(() => resume.focus({ preventScroll: true }));
  }

  hidePause(): void {
    if (this.pauseOverlay) {
      this.pauseOverlay.remove();
      this.pauseOverlay = null;
    }
  }

  private forfeitNote(): string {
    const snap = this.snapshot;
    switch (snap.mode) {
      case 'career':
        return 'Returning to briefing abandons this attempt without a result or record. Owned gear is unchanged; retry is free.';
      case 'bossrush':
        return 'One life, no checkpoint for records — abandoning or restarting resets the gauntlet.';
      case 'daily':
        return 'Retry keeps this date, seed and loadout. Abandoning gives no completion reward or record; one reward per date.';
      case 'freestyle':
        return 'Sandbox only — no Credits, unlocks or records. Borrowed equipment never leaves the sandbox.';
      case 'classic':
        return 'Classic best is recorded only when the hull is destroyed; leaving ends the flight without a record.';
      case 'evolved':
        return 'Blocks pay on death; abandoning or restarting forfeits unbanked provisional Credits.';
    }
  }

  setPaused(v: boolean): void {
    if (this.paused === v) return;
    this.paused = v;
    if (v) {
      this.app.input.clearHeld();
      this.prevFireDown = false;
      this.showPause();
    } else {
      this.hidePause();
      this.requireFreshFire = true;
      this.run.freshInput();
      this.app.input.clearHeld();
      this.app.audio.startMusic('battle');
      this.app.hideSettingsOverlay();
    }
    this.updateCursor();
  }

  private updateCursor(): void {
    const modal =
      this.paused ||
      !!this.draftOverlay ||
      !!this.gateOverlay ||
      this.run.phase === 'draft' ||
      this.run.phase === 'gate' ||
      this.run.phase === 'finishing' ||
      this.run.phase === 'ended';
    document.body.classList.toggle('playing', !modal);
    this.app.setReticleVisible(!modal);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hidePause();
    if (this.draftOverlay) this.draftOverlay.remove();
    if (this.gateOverlay) this.gateOverlay.remove();
    this.pauseOverlay = null;
    this.draftOverlay = null;
    this.gateOverlay = null;
    clear(this.hudRoot);
    this.hudRoot.classList.remove('critical');
    this.hudRoot.classList.add('hidden');
    document.body.classList.remove('playing');
    this.app.setReticleVisible(false);
    this.audio.setPressure(0);
    this.audio.setBossPhrase(null);
    this.app.input.clearHeld();
    this.run.dispose();
  }
}
