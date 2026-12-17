import { Application, Container, Sprite } from 'pixi.js';
import type { AudioEngine } from '../audio';
import type { Input } from '../input';
import { Background } from '../background';
import type { GameTextures } from '../textures';
import { ProfileService, type SettingsData } from '../profile/profile';
import { SHIP_ORDER, SHIPS, type ShipId } from '../content/ships';
import { MISSIONS, MISSION_MAP } from '../content/missions';
import { Run } from '../run/engine';
import { planFlight, requestFromSnapshot, type FlightRequest } from '../run/planner';
import { settleFlight } from '../run/settlement';
import type { LaunchSnapshot, SettledResult } from '../run/types';
import { FlightView } from './FlightView';
import { ce, clear } from './dom';
import { renderHome } from './screens/home';
import { renderCareer } from './screens/career';
import { renderFreestyle } from './screens/freestyle';
import { renderEndless } from './screens/endless';
import { renderChallenges } from './screens/challenges';
import { renderHangar } from './screens/hangar';
import { renderFlightLog } from './screens/flightlog';
import { renderSettings } from './screens/settings';
import { renderResults } from './screens/results';

export type ScreenName =
  | 'home'
  | 'career'
  | 'freestyle'
  | 'endless'
  | 'challenges'
  | 'hangar'
  | 'log'
  | 'settings'
  | 'results';

export interface HistoryEntry {
  name: ScreenName;
  param?: unknown;
  returnFocus?: string;
  scroll?: number;
}

export interface PreviewOpts {
  locked?: boolean;
  demo?: boolean;
}

export class App {
  readonly profile: ProfileService;
  readonly bg: Background;
  readonly previewLayer = new Container();
  private readonly previewShip: Sprite;
  private readonly previewFlame: Sprite;
  private previewEl: HTMLElement | null = null;
  private previewShipId: ShipId = 'vanguard';
  private previewPaint = 'stock';
  private previewLocked = false;
  private previewDemo = false;
  private menuTime = 0;

  readonly screenRoot: HTMLElement;
  readonly hudRoot: HTMLElement;
  readonly overlaysRoot: HTMLElement;
  readonly modalRoot: HTMLElement;
  private readonly reticle: HTMLElement;
  private readonly reticleRing: HTMLElement | null;
  private readonly bannerEl: HTMLElement;
  private readonly bannerMain: HTMLElement;
  private readonly bannerSub: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly flashEl: HTMLElement;

  history: HistoryEntry[] = [{ name: 'home' }];
  screenState: {
    careerMission?: string;
    hangarShip?: ShipId;
    hangarTab?: 'fleet' | 'refit' | 'paint' | 'test';
    challengeShip?: ShipId;
    endlessShip?: ShipId;
  } = {};

  flight: FlightView | null = null;
  snapshot: LaunchSnapshot | null = null;
  currentRequest: FlightRequest | null = null;
  lastResult: SettledResult | null = null;
  lastSnapshot: LaunchSnapshot | null = null;
  lastRetryRequest: FlightRequest | null = null;

  private modal: HTMLElement | null = null;
  private settingsOverlay: HTMLElement | null = null;
  private pendingFocus: string | null = null;
  private pendingScroll: number | null = null;
  private stopCountdown?: () => void;
  private reticleVisible = false;
  private reticleDown = false;
  private bannerTimer = 0;
  private toastTimer = 0;
  private toastHideTimer = 0;
  private audioUnlocked = false;

  constructor(
    private readonly pixi: Application,
    readonly textures: GameTextures,
    readonly input: Input,
    readonly audio: AudioEngine,
  ) {
    this.profile = new ProfileService();
    this.bg = new Background(textures);
    this.bg.resize(window.innerWidth, window.innerHeight);
    this.pixi.stage.addChild(this.bg.container, this.previewLayer);

    this.previewFlame = new Sprite(textures.particle);
    this.previewFlame.anchor.set(0.5);
    this.previewFlame.blendMode = 'add';
    this.previewFlame.tint = 0xffffff;
    this.previewFlame.visible = false;
    this.previewShip = new Sprite(textures.ship);
    this.previewShip.anchor.set(0.5);
    this.previewLayer.addChild(this.previewFlame, this.previewShip);
    this.previewLayer.visible = false;

    // DOM roots (built in index.html).
    this.screenRoot = document.getElementById('screen-root') as HTMLElement;
    this.hudRoot = document.getElementById('hud-root') as HTMLElement;
    this.overlaysRoot = document.getElementById('flight-overlays') as HTMLElement;
    this.modalRoot = document.getElementById('modal-root') as HTMLElement;
    this.reticle = document.getElementById('reticle') as HTMLElement;
    this.reticleRing = this.reticle.querySelector('.ring');
    this.bannerEl = document.getElementById('wave-banner') as HTMLElement;
    this.bannerMain = document.getElementById('banner-main') as HTMLElement;
    this.bannerSub = document.getElementById('banner-sub') as HTMLElement;
    this.toastEl = document.getElementById('toast') as HTMLElement;
    this.flashEl = document.getElementById('hit-flash') as HTMLElement;
    this.hudRoot.classList.add('hidden');
    this.bannerEl.classList.add('hidden');
    this.toastEl.classList.add('hidden');

    this.input.setBindings(this.profile.data.settings.bindings);
    this.applyAudioSettings();
    this.input.mouse.x = window.innerWidth / 2;
    this.input.mouse.y = window.innerHeight * 0.28;

    this.pixi.canvas.draggable = false;
    this.pixi.canvas.setAttribute('draggable', 'false');
    this.pixi.canvas.style.setProperty('user-select', 'none');
    this.pixi.canvas.style.setProperty('-webkit-user-select', 'none');
    this.pixi.canvas.style.setProperty('-webkit-user-drag', 'none');
    this.pixi.canvas.style.setProperty('touch-action', 'none');

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('dragstart', this.onDragStart, true);
    document.addEventListener('selectstart', this.onSelectStart, true);
    const gesture = (): void => this.onGesture();
    window.addEventListener('pointerdown', gesture, { passive: true });
    window.addEventListener('keydown', gesture, { passive: true });
    this.profile.subscribe(() => {
      this.applyAudioSettings();
      this.syncSaveChip();
    });

    this.render();
  }

  get canvas(): HTMLCanvasElement {
    return this.pixi.canvas;
  }

  // -------------------------------------------------------------------------
  // Gesture / settings
  // -------------------------------------------------------------------------

  private onGesture(): void {
    if (!this.audioUnlocked) {
      this.audioUnlocked = true;
      this.audio.unlock();
    }
    this.audio.unlock();
    if (this.flight) {
      if (!this.flight.paused) this.audio.startMusic('battle');
    } else {
      this.audio.startMusic('hangar');
    }
  }

  applyAudioSettings(): void {
    const s = this.profile.data.settings;
    this.input.setBindings(s.bindings);
    this.audio.setBusGains(s.musicGain, s.sfxGain);
    if (this.audio.muted !== s.muted) this.audio.setMuted(s.muted);
  }

  setting(): SettingsData {
    return this.profile.data.settings;
  }

  private syncSaveChip(): void {
    const right = document.querySelector<HTMLElement>('.topbar-right');
    if (!right) return;
    const existing = right.querySelector<HTMLElement>('.save-warn-chip');
    const status = this.profile.saveStatus;
    if (status === 'saved') {
      existing?.remove();
      return;
    }
    if (existing) return;
    const warn = ce(
      'button',
      'topbar-chip warn-chip save-warn-chip ui-clickable',
      status === 'readonly' ? 'READ-ONLY · EXPORT' : 'NOT SAVED — EXPORT',
    );
    warn.type = 'button';
    warn.addEventListener('click', () => this.openSettingsSection('profile'));
    right.append(warn);
  }

  private openSettingsSection(section: 'developer' | 'profile'): void {
    if (this.history[this.history.length - 1].name === 'settings') this.replace('settings', section);
    else this.go('settings', section);
  }

  toggleMute(): void {
    const muted = this.audio.toggleMute();
    this.profile.updateSettings({ muted });
    const mute = document.querySelector<HTMLInputElement>('#settings-mute');
    if (mute) mute.checked = muted;
    const btns = document.querySelectorAll<HTMLButtonElement>('.js-sound-toggle');
    btns.forEach((b) => {
      b.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
      b.classList.toggle('off', muted);
      b.setAttribute('aria-pressed', String(muted));
    });
  }

  updateSettings(patch: Partial<SettingsData>): void {
    this.profile.updateSettings(patch);
    this.applyAudioSettings();
  }

  // -------------------------------------------------------------------------
  // Navigation
  // -------------------------------------------------------------------------

  private currentFocusKey(): string | null {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return null;
    return el.dataset.focusKey ?? el.id ?? null;
  }

  go(name: ScreenName, param?: unknown): void {
    if (this.flight) return;
    const returnFocus = this.currentFocusKey() ?? undefined;
    const cur = this.history[this.history.length - 1];
    if (cur) cur.scroll = this.screenRoot.scrollTop;
    if (name === 'career') {
      const p = param as { missionId?: string } | undefined;
      if (p?.missionId) this.screenState.careerMission = p.missionId;
    }
    if (name !== 'results' && name !== 'settings') this.profile.setLastDestination(name);
    this.pendingScroll = 0;
    this.history.push({ name, param, returnFocus, scroll: 0 });
    this.render();
  }

  replace(name: ScreenName, param?: unknown): void {
    if (this.flight) return;
    this.history[this.history.length - 1] = { name, param, returnFocus: undefined };
    this.render();
  }

  openScreenFresh(name: ScreenName, param?: unknown): void {
    if (this.flight) return;
    this.history = [{ name: 'home', scroll: 0 }, { name, param, scroll: 0 }];
    this.pendingFocus = null;
    this.pendingScroll = 0;
    this.render();
  }

  back(): void {
    if (this.flight) return;
    if (this.modal) {
      this.closeModal();
      return;
    }
    if (this.history.length > 1) {
      const popped = this.history.pop()!;
      const prev = this.history[this.history.length - 1];
      this.pendingFocus = popped.returnFocus ?? null;
      this.pendingScroll = prev?.scroll ?? 0;
      this.render();
    } else {
      this.history = [{ name: 'home', scroll: 0 }];
      this.pendingScroll = 0;
      this.pendingFocus = null;
      this.render();
    }
  }

  home(): void {
    if (this.flight) return;
    this.history = [{ name: 'home', scroll: 0 }];
    this.pendingFocus = null;
    this.pendingScroll = 0;
    this.render();
  }

  refresh(focusKey?: string): void {
    if (this.flight) return;
    const top = this.history[this.history.length - 1];
    const key = focusKey ?? this.currentFocusKey();
    const scroll = this.screenRoot.scrollTop;
    if (key) this.pendingFocus = key;
    this.renderInner(top, scroll);
  }

  private render(): void {
    if (this.flight) return;
    const scroll = this.pendingScroll ?? 0;
    this.pendingScroll = null;
    this.renderInner(this.history[this.history.length - 1], scroll);
  }

  private renderInner(top: HistoryEntry, scrollTarget: number): void {
    this.stopCountdown?.();
    this.stopCountdown = undefined;
    this.input.bindCapture = null;
    this.clearPreview();
    clear(this.screenRoot);
    this.screenRoot.classList.remove('hidden');
    this.hudRoot.classList.add('hidden');
    clear(this.overlaysRoot);
    const shell = ce('div', 'app-shell');
    shell.append(this.buildTopBar(top));
    const content = ce('main', 'screen-content');
    shell.append(content);
    this.screenRoot.append(shell);

    switch (top.name) {
      case 'home':
        renderHome(this, content);
        break;
      case 'career':
        renderCareer(this, content, top.param);
        break;
      case 'freestyle':
        renderFreestyle(this, content);
        break;
      case 'endless':
        renderEndless(this, content, top.param === 'evolved');
        break;
      case 'challenges':
        this.stopCountdown = renderChallenges(this, content);
        break;
      case 'hangar':
        renderHangar(this, content, top.param);
        break;
      case 'log':
        renderFlightLog(this, content);
        break;
      case 'settings':
        renderSettings(this, content, {
          inFlight: false,
          section: top.param === 'developer' || top.param === 'profile' ? top.param : undefined,
        });
        top.param = undefined;
        break;
      case 'results':
        renderResults(this, content);
        break;
    }

    if (scrollTarget > 0) this.screenRoot.scrollTop = scrollTarget;
    else this.screenRoot.scrollTop = 0;
    this.applyFocus();
  }

  private applyFocus(): void {
    requestAnimationFrame(() => {
      let target: HTMLElement | null = null;
      if (this.pendingFocus) {
        const key = this.pendingFocus;
        target =
          document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(key)}"]`) ??
          document.getElementById(key);
        this.pendingFocus = null;
      }
      if (!target) target = this.screenRoot.querySelector<HTMLElement>('[data-autofocus]:not(:disabled)');
      if (!target) {
        const main = this.screenRoot.querySelector('main')!;
        target = this.focusables(main)[0] ?? this.focusables(this.screenRoot)[0] ?? null;
      }
      target?.focus({ preventScroll: true });
    });
  }

  private buildTopBar(top: HistoryEntry): HTMLElement {
    const bar = ce('header', 'topbar');
    const left = ce('div', 'topbar-left');
    if (this.history.length > 1) {
      const back = ce('button', 'topbar-btn ui-clickable', '← BACK');
      back.type = 'button';
      back.dataset.focusKey = 'topbar-back';
      back.addEventListener('click', () => this.back());
      left.append(back);
    }
    const homeBtn = ce('button', 'brand-btn ui-clickable', 'NEON VANGUARD');
    homeBtn.type = 'button';
    homeBtn.title = 'Home';
    homeBtn.dataset.focusKey = 'brand-home';
    homeBtn.addEventListener('click', () => {
      if (top.name !== 'home') this.home();
    });
    left.append(homeBtn);
    bar.append(left);

    const right = ce('div', 'topbar-right');
    const callsign = this.profile.data.settings.callsign || 'PILOT-01';
    const cs = callsign.toUpperCase().startsWith('PILOT') ? callsign : `PILOT ${callsign}`;
    right.append(ce('span', 'topbar-chip', cs));
    right.append(ce('span', 'topbar-chip credits-chip', `${this.profile.data.economy.credits} CR`));
    if (this.profile.data.settings.unlockAll) {
      const testChip = ce('button', 'topbar-chip test-chip ui-clickable', 'TEST UNLOCK ON');
      testChip.type = 'button';
      testChip.title = 'Temporary unlock-all test mode — click to manage in Settings';
      testChip.addEventListener('click', () => this.openSettingsSection('developer'));
      right.append(testChip);
    }
    const status = this.profile.saveStatus;
    if (status !== 'saved') {
      const warn = ce(
        'button',
        'topbar-chip warn-chip save-warn-chip ui-clickable',
        status === 'readonly' ? 'READ-ONLY · EXPORT' : 'NOT SAVED — EXPORT',
      );
      warn.type = 'button';
      warn.addEventListener('click', () => this.openSettingsSection('profile'));
      right.append(warn);
    }
    const snd = ce('button', 'topbar-btn js-sound-toggle ui-clickable', this.audio.muted ? 'SOUND OFF' : 'SOUND ON');
    snd.type = 'button';
    snd.classList.toggle('off', this.audio.muted);
    snd.setAttribute('aria-pressed', String(this.audio.muted));
    snd.dataset.focusKey = 'topbar-sound';
    snd.addEventListener('click', () => this.toggleMute());
    right.append(snd);
    const settings = ce('button', 'topbar-btn ui-clickable', 'SETTINGS');
    settings.type = 'button';
    settings.dataset.focusKey = 'topbar-settings';
    settings.addEventListener('click', () => this.go('settings'));
    if (top.name !== 'settings') right.append(settings);
    bar.append(right);
    return bar;
  }

  private onResize = (): void => {
    if (this.flight) this.flight.layout();
    else this.bg.resize(window.innerWidth, window.innerHeight);
  };

  // -------------------------------------------------------------------------
  // Preview (Pixi ship behind menus)
  // -------------------------------------------------------------------------

  clearPreview(): void {
    this.previewEl = null;
    this.previewLayer.visible = false;
    this.previewFlame.visible = false;
  }

  setPreview(shipId: ShipId, paintId: string, el: HTMLElement, opts: PreviewOpts = {}): void {
    this.previewEl = el;
    this.previewShipId = shipId;
    this.previewPaint = paintId;
    this.previewLocked = opts.locked === true;
    this.previewDemo = opts.demo === true;
    this.menuTime = 0;
    this.previewLayer.visible = true;
    this.previewShip.texture = this.textures.ships[shipId];
    const col = this.profile.paintColors(shipId, paintId);
    this.previewShip.tint = col.primary;
    this.previewShip.alpha = this.previewLocked ? 0.45 : 1;
    this.previewFlame.tint = col.accent;
  }

  private updatePreview(dt: number): void {
    if (!this.previewEl || !this.previewLayer.visible) return;
    const rect = this.previewEl.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) {
      this.previewShip.visible = false;
      this.previewFlame.visible = false;
      return;
    }
    const ship = SHIPS[this.previewShipId];
    const t = this.menuTime;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const fit = Math.min(rect.width, rect.height);
    const scale = Math.max(0.5, (fit * 0.62) / 128);
    this.previewShip.visible = true;
    this.previewShip.position.set(cx, cy + Math.sin(t * 1.3) * fit * 0.03);
    this.previewShip.rotation = Math.sin(t * 0.45) * 0.06;
    this.previewShip.scale.set(scale);

    // Texture noses point up. Transform the exhaust offset with the final demo pose.
    const { x, y, rotation } = this.previewShip;
    const exhaust = scale * 19;
    this.previewFlame.visible = true;
    this.previewFlame.position.set(x - Math.sin(rotation) * exhaust, y + Math.cos(rotation) * exhaust);
    this.previewFlame.rotation = rotation;
    this.previewFlame.scale.set(scale * 1.5, scale * (1.8 + Math.sin(t * 9.1) * 0.25));
    this.previewFlame.alpha = (0.55 + Math.sin(t * 8.2) * 0.12) * (this.previewLocked ? 0.4 : 1);
  }



  // -------------------------------------------------------------------------
  // Flight lifecycle
  // -------------------------------------------------------------------------

  private runOptions() {
    const s = this.profile.data.settings;
    return {
      hints: s.tutorialHints,
      fireToggle: s.fireMode === 'toggle',
      shake: s.shake,
      reduceFlashes: s.reduceFlashes,
      reduceMotion: s.reduceMotion,
      highContrast: s.highContrast,
      fxDensity: s.fxDensity,
    };
  }

  startFlight(req: FlightRequest): void {
    this.stopCountdown?.();
    this.stopCountdown = undefined;
    this.closeModal();
    this.closeSettingsOverlay();
    this.clearPreview();
    if (this.flight) this.disposeFlight();
    this.audio.unlock();
    const snapshot = planFlight(req, this.profile);
    const run = new Run(this.textures, this.bg, this.audio, snapshot, this.runOptions());
    this.pixi.stage.addChild(run.world);
    this.snapshot = snapshot;
    this.currentRequest = req;
    this.screenRoot.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
    this.flight = new FlightView(this, run, snapshot, req);
    this.audio.startMusic('battle');
  }

  retryRequestFor(snapshot: LaunchSnapshot, original: FlightRequest | null): FlightRequest {
    if (snapshot.isTestFlight) {
      const ranks = snapshot.stats.refitRanks;
      return {
        mode: 'freestyle',
        testFlight: {
          ship: snapshot.shipId,
          paint: snapshot.stats.paintId,
          refit: [ranks.drive, ranks.systems, ranks.reactor],
          spec: snapshot.stats.spec,
        },
      };
    }
    return requestFromSnapshot(snapshot, original ?? undefined);
  }

  restartFlight(): void {
    if (!this.flight || !this.snapshot) return;
    const req = this.retryRequestFor(this.snapshot, this.currentRequest);
    this.disposeFlight();
    this.startFlight(req);
  }

  quitActiveFlight(): void {
    if (!this.flight) return;
    const fv = this.flight;
    fv.setPaused(false);
    fv.run.quitFlight();
    // The finishing beat resolves on the next tick.
    this.input.clearHeld();
    fv.tick(16);
  }

  returnToHangar(): void {
    if (!this.flight) return;
    this.disposeFlight();
    this.snapshot = null;
    this.currentRequest = null;
    this.screenRoot.classList.remove('hidden');
    const top = this.history[this.history.length - 1];
    if (!top || top.name !== 'hangar') {
      this.history = [
        { name: 'home', scroll: 0 },
        { name: 'hangar', param: { returnTo: 'home' }, scroll: 0 },
      ];
    }
    this.pendingFocus = null;
    this.pendingScroll = 0;
    this.audio.stopMusic();
    this.audio.startMusic('hangar');
    this.render();
  }

  /** Abandon the current flight without settling a result or record, returning to its source screen. */
  abandonFlight(): void {
    if (!this.flight) return;
    const snap = this.snapshot;
    if (snap?.isTestFlight) {
      this.returnToHangar();
      return;
    }
    const mode = snap?.mode ?? 'classic';
    const missionId = snap?.missionId;
    this.disposeFlight();
    this.snapshot = null;
    this.currentRequest = null;
    this.screenRoot.classList.remove('hidden');
    this.audio.stopMusic();
    this.audio.startMusic('hangar');
    let entry: HistoryEntry;
    if (mode === 'career') {
      this.screenState.careerMission = missionId;
      entry = { name: 'career', scroll: 0 };
    } else if (mode === 'freestyle') entry = { name: 'freestyle', scroll: 0 };
    else if (mode === 'daily' || mode === 'bossrush') entry = { name: 'challenges', scroll: 0 };
    else if (mode === 'evolved' || mode === 'classic') entry = { name: 'endless', scroll: 0 };
    else entry = { name: 'home', scroll: 0 };
    this.history = [{ name: 'home', scroll: 0 }, entry];
    this.pendingFocus = null;
    this.pendingScroll = 0;
    this.render();
  }

  /** Abandon the current flight without settling, returning straight to the Main Menu. */
  abandonFlightToHome(): void {
    if (!this.flight) return;
    this.disposeFlight();
    this.snapshot = null;
    this.currentRequest = null;
    this.screenRoot.classList.remove('hidden');
    this.audio.stopMusic();
    this.audio.startMusic('hangar');
    this.history = [{ name: 'home', scroll: 0 }];
    this.pendingFocus = null;
    this.pendingScroll = 0;
    this.render();
  }

  private disposeFlight(): void {
    const fv = this.flight;
    if (!fv) return;
    this.flight = null;
    fv.dispose();
    window.clearTimeout(this.bannerTimer);
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.toastHideTimer);
    this.bannerEl.className = 'hidden';
    this.toastEl.className = 'hidden';
    this.flashEl.style.transition = 'none';
    this.flashEl.style.opacity = '0';
    this.hudRoot.classList.add('hidden');
    clear(this.overlaysRoot);
  }

  onFlightEnded(fv: FlightView): void {
    if (this.flight !== fv) return;
    const facts = fv.run.finalFacts;
    const snap = fv.snapshot;
    if (!facts) return;
    const result = settleFlight(facts, snap, this.profile);
    this.lastResult = result;
    this.lastSnapshot = snap;
    this.lastRetryRequest = this.retryRequestFor(snap, fv.request);
    this.disposeFlight();
    this.snapshot = null;
    this.currentRequest = null;
    this.screenRoot.classList.remove('hidden');
    this.history = [{ name: 'home' }, { name: 'results', param: result }];
    this.audio.stopMusic();
    this.audio.startMusic('hangar');
    this.render();
  }

  // -------------------------------------------------------------------------
  // Pause / settings overlay / dialogs
  // -------------------------------------------------------------------------

  setPaused(v: boolean): void {
    if (!this.flight) return;
    this.flight.setPaused(v);
  }

  private handlePauseKey(): void {
    if (this.modal) return;
    if (!this.flight) return;
    if (this.settingsOverlay) {
      this.closeSettingsOverlay();
      return;
    }
    const phase = this.flight.run.phase;
    if (phase === 'finishing' || phase === 'ended') return;
    this.setPaused(!this.flight.paused);
  }

  openSettingsOverlay(): void {
    if (!this.flight) return;
    this.closeSettingsOverlay();
    const overlay = ce('section', 'overlay settings-overlay');
    const panel = ce('div', 'panel settings-panel wide-panel');
    const head = ce('div', 'panel-head');
    head.append(ce('div', 'kicker', '// SYSTEM CONFIG'));
    const title = ce('h2', 'overlay-title', 'SETTINGS');
    head.append(title);
    const closeBtn = ce('button', 'topbar-btn ui-clickable', 'BACK TO PAUSE');
    closeBtn.type = 'button';
    closeBtn.dataset.autofocus = '1';
    closeBtn.addEventListener('click', () => this.closeSettingsOverlay());
    head.append(closeBtn);
    panel.append(head);
    const body = ce('div', 'settings-inner');
    panel.append(body);
    overlay.append(panel);
    this.modalRoot.append(overlay);
    this.settingsOverlay = overlay;
    renderSettings(this, body, { inFlight: true });
    requestAnimationFrame(() => closeBtn.focus());
  }

  closeSettingsOverlay(): void {
    if (this.settingsOverlay) {
      this.input.bindCapture = null;
      this.settingsOverlay.remove();
      this.settingsOverlay = null;
    }
    if (this.flight?.paused) {
      const resumeBtn = this.overlaysRoot.querySelector<HTMLButtonElement>('[data-autofocus]');
      resumeBtn?.focus();
    }
  }

  hideSettingsOverlay(): void {
    this.closeSettingsOverlay();
  }

  confirmDialog(message: string, onYes: () => void, yesLabel = 'CONFIRM'): void {
    this.closeModal();
    const overlay = ce('section', 'overlay confirm-overlay');
    const panel = ce('div', 'panel small-panel');
    panel.append(ce('div', 'kicker danger', '// CONFIRM'));
    const text = ce('p', 'confirm-text', message);
    panel.append(text);
    const row = ce('div', 'btn-row');
    const cancel = ce('button', 'primary-btn ui-clickable', 'CANCEL');
    cancel.type = 'button';
    cancel.dataset.autofocus = '1';
    cancel.addEventListener('click', () => this.closeModal());
    const yes = ce('button', 'ghost-btn danger ui-clickable', yesLabel);
    yes.type = 'button';
    yes.addEventListener('click', () => {
      this.closeModal();
      onYes();
    });
    row.append(cancel, yes);
    panel.append(row);
    overlay.append(panel);
    this.modalRoot.append(overlay);
    this.modal = overlay;
    requestAnimationFrame(() => cancel.focus());
  }

  private closeModal(): void {
    if (this.modal) {
      this.modal.remove();
      this.modal = null;
    }
  }

  // -------------------------------------------------------------------------
  // Shared feedback
  // -------------------------------------------------------------------------

  showToast(text: string, tone: string, ms = 1600): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.toastHideTimer);
    this.toastEl.textContent = text;
    this.toastEl.className = tone === 'cyan' ? '' : tone;
    this.toastEl.classList.remove('hidden');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
      this.toastHideTimer = window.setTimeout(() => this.toastEl.classList.add('hidden'), 240);
    }, ms);
  }

  showBanner(main: string, sub: string, variant: 'normal' | 'boss' | 'clear' = 'normal'): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerMain.textContent = main;
    this.bannerSub.textContent = sub;
    this.bannerEl.className = variant === 'normal' ? '' : variant;
    this.bannerEl.classList.remove('hidden');
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('show');
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
      this.bannerEl.classList.add('hidden');
    }, 1950);
  }

  flash(kind: 'hurt' | 'nova' | 'heal'): void {
    if (this.profile.data.settings.reduceFlashes && kind !== 'hurt') return;
    const bg =
      kind === 'hurt'
        ? 'radial-gradient(ellipse at center, rgba(255,40,80,0) 30%, rgba(255,30,75,0.62) 100%)'
        : kind === 'nova'
          ? 'radial-gradient(circle at center, rgba(190,250,255,0.5) 0%, rgba(80,220,255,0.18) 45%, rgba(80,220,255,0) 75%)'
          : 'radial-gradient(ellipse at center, rgba(57,245,179,0) 40%, rgba(57,245,179,0.35) 100%)';
    const el = this.flashEl;
    el.style.transition = 'none';
    el.style.background = bg;
    el.style.opacity = kind === 'nova' ? '0.9' : '1';
    void el.offsetWidth;
    el.style.transition = `opacity ${kind === 'nova' ? 0.55 : 0.45}s ease-out`;
    el.style.opacity = '0';
  }

  setReticleVisible(v: boolean): void {
    if (this.reticleVisible !== v) {
      this.reticleVisible = v;
      this.reticle.classList.toggle('visible', v);
    }
  }

  private updateReticle(): void {
    if (!this.reticleVisible) return;
    const x = this.input.mouse.x;
    const y = this.input.mouse.y;
    this.reticle.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    const down = this.input.mouse.down || this.input.actionDown('fire');
    if (down !== this.reticleDown) {
      this.reticleDown = down;
      this.reticle.classList.toggle('down', down);
      this.reticleRing?.classList.toggle('down', down);
    }
  }

  // -------------------------------------------------------------------------
  // Ticker / input
  // -------------------------------------------------------------------------

  tick(deltaMS: number): void {
    const dt = Math.min(50, deltaMS) / 1000;
    this.menuTime += dt;
    if (this.flight) {
      this.flight.tick(deltaMS);
      if (!this.flight || this.flight.paused) {
        // keep bg still while paused; reticle hidden by flight
      } else {
        this.updateReticle();
      }
    } else {
      this.bg.update(dt);
      this.updatePreview(dt);
      this.setReticleVisible(false);
    }
    this.input.endFrame();
  }

  private focusables(container: HTMLElement): HTMLElement[] {
    const sel =
      'button:not([disabled], [tabindex="-1"]), summary, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(container.querySelectorAll<HTMLElement>(sel)).filter((el) => {
      if (el.classList.contains('hidden')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
  }

  private activeOverlayRoot(): HTMLElement | null {
    if (this.modal) return this.modal;
    if (this.settingsOverlay) return this.settingsOverlay;
    if (this.flight?.paused) return this.overlaysRoot;
    if (this.flight && (this.flight.run.phase === 'draft' || this.flight.run.phase === 'gate')) {
      return this.overlaysRoot;
    }
    return null;
  }

  private moveFocus(code: string): void {
    const root = this.activeOverlayRoot() ?? this.screenRoot;
    const list = this.focusables(root);
    if (list.length === 0) return;
    let idx = list.indexOf(document.activeElement as HTMLElement);
    if (idx === -1) idx = 0;
    else if (code === 'ArrowUp' || code === 'ArrowLeft') idx = (idx - 1 + list.length) % list.length;
    else idx = (idx + 1) % list.length;
    list[idx]?.focus();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.input.bindCapture) return;
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName ?? '';
    const isForm =
      tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target?.isContentEditable ?? false);
    if (e.code === 'Escape') {
      if (this.modal) {
        this.closeModal();
        e.preventDefault();
        return;
      }
      if (this.settingsOverlay) {
        this.closeSettingsOverlay();
        e.preventDefault();
        return;
      }
      if (this.flight) {
        const phase = this.flight.run.phase;
        if (phase === 'finishing' || phase === 'ended') return;
        this.handlePauseKey();
        e.preventDefault();
        return;
      }
      if (isForm) (target as HTMLElement).blur();
      if (this.history.length > 1) {
        this.back();
        e.preventDefault();
      }
      return;
    }
    if (isForm) return;
    const muteCode = this.profile.data.settings.bindings.mute;
    if (e.code === muteCode && !e.repeat) {
      e.preventDefault();
      this.toggleMute();
      return;
    }
    const pauseCode = this.profile.data.settings.bindings.pause;
    if ((e.code === pauseCode || e.code === 'KeyP') && !e.repeat) {
      if (this.flight) {
        e.preventDefault();
        this.handlePauseKey();
      }
      return;
    }
    if (!this.flight || this.flight.paused || this.flight.run.phase !== 'active') {
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        this.moveFocus(e.code);
      }
    }
  };

  private isEditableTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
  }

  private onDragStart = (e: DragEvent): void => {
    if (this.isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  private onSelectStart = (e: Event): void => {
    if (this.isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  private onVisibility = (): void => {
    if (document.hidden && this.flight && this.flight.run.phase === 'active' && !this.flight.paused) {
      this.setPaused(true);
    }
  };

  private onBlur = (): void => {
    if (this.flight && this.flight.run.phase === 'active' && !this.flight.paused) {
      this.setPaused(true);
    }
  };
}

export function missionById(id: string) {
  return MISSION_MAP[id];
}

export function firstMissionId(): string {
  return MISSIONS[0].id;
}

export function ownedShipOrder(): ShipId[] {
  return SHIP_ORDER;
}
