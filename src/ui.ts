export interface HudState {
  score: number;
  wave: number;
  hp: number;
  maxHp: number;
  combo: number;
  comboRatio: number;
  nova: number; // 0..100
  dash: number; // 0..1 (1 = ready)
  bossName: string | null;
  bossHpRatio: number;
  bossEnraged: boolean;
}

export interface GameOverResult {
  score: number;
  wave: number;
  kills: number;
  best: number;
  isNewBest: boolean;
}

export interface UIActions {
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onToggleSound: () => void;
  onPauseToggle: () => void;
}

type VoidEl = HTMLElement;

function $<T extends HTMLElement = VoidEl>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');

export class UI {
  private readonly ui = $('ui');
  private readonly hud = $('hud');
  private readonly reticle = $('reticle');
  private readonly flashEl = $('hit-flash');
  private readonly scoreEl = $('score');
  private readonly waveEl = $('wave-val');
  private readonly comboEl = $('combo');
  private readonly comboVal = $('combo-val');
  private readonly comboFill = $('combo-fill');
  private readonly hpPips = $('hp-pips');
  private readonly dashMeter = document.querySelector('.dash-meter') as HTMLElement;
  private readonly dashFill = $('dash-fill');
  private readonly novaPanel = document.querySelector('.hud-bottom-right') as HTMLElement;
  private readonly novaLabel = $('nova-label');
  private readonly novaFill = $('nova-fill');
  private readonly novaKey = $('nova-key');
  private readonly bossBar = $('boss-bar');
  private readonly bossName = $('boss-name');
  private readonly bossPct = $('boss-pct');
  private readonly bossFill = $('boss-fill');

  private readonly banner = $('wave-banner');
  private readonly bannerMain = $('banner-main');
  private readonly bannerSub = $('banner-sub');
  private readonly toastEl = $('toast');

  private readonly overlayStart = $('overlay-start');
  private readonly overlayPause = $('overlay-pause');
  private readonly overlayOver = $('overlay-over');

  private readonly bestStart = $('best-start');
  private readonly finalScore = $('final-score');
  private readonly finalWave = $('final-wave');
  private readonly finalKills = $('final-kills');
  private readonly finalBest = $('final-best');
  private readonly newBest = $('new-best');
  private readonly btnSound = $<HTMLButtonElement>('btn-sound');

  private pips: HTMLElement[] = [];
  private pipCount = -1;

  // caches
  private lastScore = -1;
  private lastWave = -1;
  private lastHp = -1;
  private lastMaxHp = -1;
  private lastCombo = -1;
  private lastComboRatio = -1;
  private lastNova = -1;
  private lastNovaReady = false;
  private lastDash = -1;
  private lastDashCooling = false;
  private lastBossName: string | null | undefined = undefined;
  private lastBossRatio = -1;
  private lastBossPct = -1;
  private lastBossEnraged = false;

  private lastRetX = -9999;
  private lastRetY = -9999;
  private retVisible = false;
  private retDown = false;

  private bannerTimer = 0;
  private toastTimer = 0;
  private toastHideTimer = 0;
  private flashTimer = 0;

  constructor(private readonly actions: UIActions) {
    const bind = (id: string, fn: () => void): void => {
      $(id).addEventListener('click', (e) => {
        // Drop focus so Space/Enter keep controlling the ship, not the button.
        (e.currentTarget as HTMLElement).blur();
        fn();
      });
    };
    bind('btn-start', () => actions.onStart());
    bind('btn-resume', () => actions.onResume());
    bind('btn-restart-pause', () => actions.onRestart());
    bind('btn-retry', () => actions.onRestart());
    bind('btn-sound', () => actions.onToggleSound());
    bind('btn-pause', () => actions.onPauseToggle());
    this.banner.addEventListener('animationend', () => {
      this.banner.classList.remove('show');
      this.banner.classList.add('hidden');
    });
  }

  private replayPanelAnim(overlay: HTMLElement): void {
    const panel = overlay.querySelector('.panel') as HTMLElement | null;
    if (!panel) return;
    panel.style.animation = 'none';
    void panel.offsetWidth;
    panel.style.animation = '';
  }

  private hideOverlay(el: HTMLElement): void {
    el.classList.add('hidden');
  }

  private showOverlay(el: HTMLElement): void {
    el.classList.remove('hidden');
    this.replayPanelAnim(el);
  }

  setMuted(muted: boolean): void {
    this.btnSound.classList.toggle('off', muted);
    this.btnSound.setAttribute('aria-pressed', String(muted));
    this.btnSound.title = muted ? 'Unmute (M)' : 'Mute (M)';
  }

  setBest(best: number): void {
    this.bestStart.textContent = fmt(best);
  }

  showStart(best: number): void {
    this.hud.classList.add('hidden');
    this.showOverlay(this.overlayStart);
    this.hideOverlay(this.overlayPause);
    this.hideOverlay(this.overlayOver);
    this.hideReticle();
    this.hideBanner();
    this.hideToast();
    document.body.classList.remove('playing');
    this.bestStart.textContent = fmt(best);
    this.resetHudCache();
  }

  showPlaying(): void {
    this.hideOverlay(this.overlayStart);
    this.hideOverlay(this.overlayPause);
    this.hideOverlay(this.overlayOver);
    this.hud.classList.remove('hidden');
    document.body.classList.add('playing');
  }

  showPause(): void {
    this.showOverlay(this.overlayPause);
    this.hideReticle();
    document.body.classList.remove('playing');
  }

  showGameOver(r: GameOverResult): void {
    this.hideOverlay(this.overlayPause);
    this.overlayOver.classList.remove('hidden');
    this.replayPanelAnim(this.overlayOver);
    this.finalScore.textContent = fmt(r.score);
    this.finalWave.textContent = String(r.wave);
    this.finalKills.textContent = fmt(r.kills);
    this.finalBest.textContent = fmt(r.best);
    this.newBest.classList.toggle('hidden', !r.isNewBest);
    this.hideReticle();
    this.hideBanner();
    this.hideToast();
    this.hud.classList.add('hidden');
    document.body.classList.remove('playing');
  }

  hideAllOverlays(): void {
    this.hideOverlay(this.overlayStart);
    this.hideOverlay(this.overlayPause);
    this.hideOverlay(this.overlayOver);
  }

  private resetHudCache(): void {
    this.lastScore = -1;
    this.lastWave = -1;
    this.lastHp = -1;
    this.lastMaxHp = -1;
    this.lastCombo = -1;
    this.lastComboRatio = -1;
    this.lastNova = -1;
    this.lastNovaReady = false;
    this.lastDash = -1;
    this.lastDashCooling = false;
    this.lastBossName = undefined;
    this.lastBossRatio = -1;
    this.lastBossPct = -1;
    this.lastBossEnraged = false;
  }

  updateHud(s: HudState): void {
    if (s.score !== this.lastScore) {
      this.lastScore = s.score;
      this.scoreEl.textContent = fmt(s.score);
    }
    if (s.wave !== this.lastWave) {
      this.lastWave = s.wave;
      this.waveEl.textContent = String(s.wave).padStart(2, '0');
    }
    if (s.maxHp !== this.lastMaxHp || s.hp !== this.lastHp) {
      if (s.maxHp !== this.lastMaxHp) {
        this.lastMaxHp = s.maxHp;
        this.pipCount = s.maxHp;
        this.pips = [];
        this.hpPips.replaceChildren();
        for (let i = 0; i < s.maxHp; i++) {
          const pip = document.createElement('div');
          pip.className = 'pip';
          this.hpPips.appendChild(pip);
          this.pips.push(pip);
        }
      }
      this.lastHp = s.hp;
      const low = s.hp <= 2;
      for (let i = 0; i < this.pips.length; i++) {
        const active = i < s.hp;
        this.pips[i].classList.toggle('active', active);
        this.pips[i].classList.toggle('low', active && low);
      }
    }
    if (s.combo !== this.lastCombo) {
      this.lastCombo = s.combo;
      this.comboVal.textContent = `x${s.combo}`;
      this.comboEl.classList.toggle('active', s.combo > 1);
    }
    const cr = Math.round(Math.max(0, Math.min(1, s.comboRatio)) * 200) / 200;
    if (cr !== this.lastComboRatio) {
      this.lastComboRatio = cr;
      this.comboFill.style.transform = `scaleX(${cr})`;
    }

    const nova = Math.round(Math.max(0, Math.min(100, s.nova)));
    if (nova !== this.lastNova) {
      this.lastNova = nova;
      this.novaFill.style.transform = `scaleX(${nova / 100})`;
    }
    const ready = nova >= 100;
    if (ready !== this.lastNovaReady) {
      this.lastNovaReady = ready;
      this.novaPanel.classList.toggle('ready', ready);
      this.novaLabel.textContent = ready ? 'NOVA READY' : 'NOVA';
      this.novaKey.textContent = ready ? '[E] FIRE' : '[E]';
    }

    const dash = Math.round(Math.max(0, Math.min(1, s.dash)) * 100) / 100;
    if (dash !== this.lastDash) {
      this.lastDash = dash;
      this.dashFill.style.transform = `scaleX(${dash})`;
    }
    const cooling = dash < 1;
    if (cooling !== this.lastDashCooling) {
      this.lastDashCooling = cooling;
      this.dashMeter.classList.toggle('cooling', cooling);
    }

    if (s.bossName !== this.lastBossName) {
      this.lastBossName = s.bossName;
      if (s.bossName) {
        this.bossBar.classList.remove('hidden');
        this.bossName.textContent = s.bossName;
      } else {
        this.bossBar.classList.add('hidden');
      }
    }
    if (s.bossName) {
      const ratio = Math.round(Math.max(0, Math.min(1, s.bossHpRatio)) * 200) / 200;
      if (ratio !== this.lastBossRatio) {
        this.lastBossRatio = ratio;
        this.bossFill.style.transform = `scaleX(${ratio})`;
      }
      const pct = Math.max(0, Math.ceil(s.bossHpRatio * 100));
      if (pct !== this.lastBossPct) {
        this.lastBossPct = pct;
        this.bossPct.textContent = `${pct}%`;
      }
      if (s.bossEnraged !== this.lastBossEnraged) {
        this.lastBossEnraged = s.bossEnraged;
        this.bossBar.classList.toggle('enraged', s.bossEnraged);
      }
    }
  }

  updateReticle(x: number, y: number, visible: boolean, down: boolean): void {
    if (visible !== this.retVisible) {
      this.retVisible = visible;
      this.reticle.classList.toggle('visible', visible);
    }
    if (!visible) return;
    const dx = Math.abs(x - this.lastRetX);
    const dy = Math.abs(y - this.lastRetY);
    if (dx > 0.2 || dy > 0.2) {
      this.lastRetX = x;
      this.lastRetY = y;
      this.reticle.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
    if (down !== this.retDown) {
      this.retDown = down;
      this.reticle.classList.toggle('down', down);
    }
  }

  hideReticle(): void {
    if (this.retVisible) {
      this.retVisible = false;
      this.reticle.classList.remove('visible');
    }
  }

  showBanner(main: string, sub: string, variant: 'normal' | 'boss' | 'clear' = 'normal'): void {
    window.clearTimeout(this.bannerTimer);
    this.bannerMain.textContent = main;
    this.bannerSub.textContent = sub;
    this.banner.className = variant === 'normal' ? '' : variant;
    this.banner.classList.remove('hidden');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
    this.bannerTimer = window.setTimeout(() => {
      this.banner.classList.remove('show');
      this.banner.classList.add('hidden');
    }, 1950);
  }

  hideBanner(): void {
    window.clearTimeout(this.bannerTimer);
    this.banner.classList.remove('show');
    this.banner.classList.add('hidden');
  }

  toast(text: string, variant: 'cyan' | 'amber' | 'mint' | 'pink' = 'cyan', duration = 1700): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.toastHideTimer);
    this.toastEl.textContent = text;
    this.toastEl.className = variant === 'cyan' ? '' : variant;
    this.toastEl.classList.remove('hidden');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('show');
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('show');
      this.toastHideTimer = window.setTimeout(() => {
        this.toastEl.classList.add('hidden');
      }, 240);
    }, duration);
  }

  hideToast(): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.toastHideTimer);
    this.toastEl.classList.remove('show');
    this.toastEl.classList.add('hidden');
  }

  flash(kind: 'hurt' | 'nova' | 'heal'): void {
    window.clearTimeout(this.flashTimer);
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
}
