type Bus = GainNode;

const STEP_DUR = 60 / 112 / 4; // 112 BPM, 16th notes

// Four-bar progression: Am, F, C, G (root notes in Hz for bass)
const BASS_ROOTS = [55.0, 43.65, 65.41, 49.0];
const ARP_CHORDS: number[][] = [
  [440.0, 523.25, 659.25],
  [349.23, 440.0, 523.25],
  [523.25, 659.25, 783.99],
  [392.0, 493.88, 587.33],
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private musicOn = false;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;

  private lastShoot = 0;
  private lastHit = 0;
  private lastPickup = 0;
  private lastEnemyShoot = 0;

  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('nv-muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  /** Must be called from a user gesture at least once. */
  unlock(): void {
    this.ensure();
  }

  private ensure(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.9;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      const sfx = ctx.createGain();
      sfx.gain.value = 0.9;
      sfx.connect(master);
      this.sfxBus = sfx;

      const music = ctx.createGain();
      music.gain.value = 0.55;
      music.connect(master);
      this.musicBus = music;

      // 1 second of white noise
      const len = Math.floor(ctx.sampleRate * 1.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      return ctx;
    } catch {
      return null;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('nv-muted', muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, t, 0.02);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ---------------------------------------------------------------------------
  // Synth primitives
  // ---------------------------------------------------------------------------

  private tone(
    bus: Bus | null,
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    when = 0,
    attack = 0.004,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus) return;
    const t0 = ctx.currentTime + when;
    const end = t0 + dur;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(10, freq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), end);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(g);
    g.connect(bus);
    osc.start(t0);
    osc.stop(end + 0.03);
  }

  private noise(
    bus: Bus | null,
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    f0: number,
    f1: number,
    when = 0,
    q = 0.8,
    attack = 0.004,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !bus || !this.noiseBuf) return;
    const t0 = ctx.currentTime + when;
    const end = t0 + dur;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(20, f0), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, f1), end);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(attack, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus);
    src.start(t0, Math.random() * 0.4);
    src.stop(end + 0.03);
  }

  private now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  // ---------------------------------------------------------------------------
  // Sound effects
  // ---------------------------------------------------------------------------

  shoot(): void {
    if (!this.ensure() || this.muted) return;
    const t = this.now();
    if (t - this.lastShoot < 0.045) return;
    this.lastShoot = t;
    const detune = 1 + (Math.random() - 0.5) * 0.08;
    this.tone(this.sfxBus, 780 * detune, 250, 0.075, 'triangle', 0.05);
    this.noise(this.sfxBus, 0.04, 0.02, 'highpass', 3500, 6000);
  }

  enemyShoot(): void {
    if (!this.ensure() || this.muted) return;
    const t = this.now();
    if (t - this.lastEnemyShoot < 0.07) return;
    this.lastEnemyShoot = t;
    this.tone(this.sfxBus, 360, 150, 0.14, 'triangle', 0.03);
  }

  hit(): void {
    if (!this.ensure() || this.muted) return;
    const t = this.now();
    if (t - this.lastHit < 0.03) return;
    this.lastHit = t;
    this.noise(this.sfxBus, 0.05, 0.055, 'bandpass', 2000, 900, 0, 1.2);
    this.tone(this.sfxBus, 420, 190, 0.05, 'triangle', 0.035);
  }

  explode(scale = 1): void {
    if (!this.ensure() || this.muted) return;
    const s = Math.min(2, Math.max(0.6, scale));
    const dur = 0.26 + 0.12 * s;
    this.noise(this.sfxBus, dur, 0.12 * Math.min(1.4, s), 'lowpass', 1600, 110, 0, 0.7);
    this.tone(this.sfxBus, 150, 40, dur * 0.9, 'sine', 0.13 * Math.min(1.3, s));
    if (s > 1.3) {
      this.noise(this.sfxBus, 0.35, 0.07, 'bandpass', 900, 300, 0.04, 0.8);
      this.tone(this.sfxBus, 90, 28, 0.5, 'sine', 0.14, 0.03);
    }
  }

  hurt(): void {
    if (!this.ensure() || this.muted) return;
    this.tone(this.sfxBus, 320, 70, 0.34, 'sawtooth', 0.11);
    this.noise(this.sfxBus, 0.28, 0.1, 'lowpass', 1400, 180);
  }

  dash(): void {
    if (!this.ensure() || this.muted) return;
    this.noise(this.sfxBus, 0.17, 0.085, 'bandpass', 500, 2400, 0, 1.6);
    this.tone(this.sfxBus, 200, 460, 0.13, 'sawtooth', 0.025);
  }

  pickup(): void {
    if (!this.ensure() || this.muted) return;
    const t = this.now();
    if (t - this.lastPickup < 0.025) return;
    this.lastPickup = t;
    const f = 860 + Math.random() * 180;
    this.tone(this.sfxBus, f, f * 1.5, 0.075, 'sine', 0.04);
  }

  heal(): void {
    if (!this.ensure() || this.muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(this.sfxBus, f, f * 1.01, 0.16, 'sine', 0.055, i * 0.06);
    });
  }

  ready(): void {
    if (!this.ensure() || this.muted) return;
    [659.25, 880, 1318.5].forEach((f, i) => {
      this.tone(this.sfxBus, f, f, 0.22, 'triangle', 0.055, i * 0.07);
    });
  }

  deny(): void {
    if (!this.ensure() || this.muted) return;
    this.tone(this.sfxBus, 170, 110, 0.09, 'square', 0.03);
  }

  nova(): void {
    if (!this.ensure() || this.muted) return;
    this.noise(this.sfxBus, 0.95, 0.24, 'lowpass', 2400, 60, 0, 0.7);
    this.tone(this.sfxBus, 240, 28, 0.85, 'sine', 0.24);
    this.tone(this.sfxBus, 900, 120, 0.4, 'sawtooth', 0.05);
    this.noise(this.sfxBus, 0.5, 0.05, 'highpass', 4000, 2000, 0.05);
  }

  waveStart(isBoss: boolean): void {
    if (!this.ensure() || this.muted) return;
    if (isBoss) {
      this.tone(this.sfxBus, 58, 44, 1.2, 'sawtooth', 0.12);
      this.tone(this.sfxBus, 87, 62, 1.0, 'square', 0.045, 0.05);
      this.noise(this.sfxBus, 0.9, 0.07, 'lowpass', 380, 90, 0.05);
    } else {
      [220, 329.63, 440].forEach((f, i) => {
        this.tone(this.sfxBus, f, f, 0.55, 'triangle', 0.035, i * 0.025, 0.04);
      });
    }
  }

  waveClear(): void {
    if (!this.ensure() || this.muted) return;
    [440, 554.37, 659.25].forEach((f, i) => {
      this.tone(this.sfxBus, f, f, 0.35, 'triangle', 0.06, i * 0.08, 0.01);
    });
  }

  gameOver(): void {
    if (!this.ensure() || this.muted) return;
    [329.63, 277.18, 220, 164.81].forEach((f, i) => {
      this.tone(this.sfxBus, f, f * 0.96, 0.42, 'triangle', 0.09, i * 0.17, 0.01);
      this.tone(this.sfxBus, f / 2, f / 2, 0.42, 'sine', 0.06, i * 0.17, 0.01);
    });
    this.noise(this.sfxBus, 1.0, 0.09, 'lowpass', 900, 80, 0.05);
  }

  // ---------------------------------------------------------------------------
  // Procedural synthwave loop
  // ---------------------------------------------------------------------------

  startMusic(): void {
    const ctx = this.ensure();
    if (!ctx || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 45);
    this.scheduleMusic();
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicOn) return;
    if (this.muted) {
      this.nextNoteTime = ctx.currentTime + 0.05;
      return;
    }
    while (this.nextNoteTime < ctx.currentTime + 0.14) {
      this.scheduleStep(this.step, this.nextNoteTime);
      this.step = (this.step + 1) % 64;
      this.nextNoteTime += STEP_DUR;
    }
  }

  private musicTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    when: number,
    filterFreq?: number,
  ): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(10, freq), when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filterFreq;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(bus);
    osc.start(when);
    osc.stop(when + dur + 0.03);
  }

  private musicNoise(
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    freq: number,
    when: number,
  ): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), when + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f);
    f.connect(g);
    g.connect(bus);
    src.start(when, Math.random() * 0.5);
    src.stop(when + dur + 0.02);
  }

  private scheduleStep(step: number, t: number): void {
    if (!this.ctx) return;
    const bar = step >> 4;
    const s = step & 15;
    const root = BASS_ROOTS[bar];

    // Bass: driving 8th notes with octave accents
    if (s % 2 === 0) {
      const octave = s === 2 || s === 10 ? 2 : s === 6 ? 1.5 : 1;
      this.musicTone(root * octave, root * octave * 0.98, STEP_DUR * 1.7, 'sawtooth', 0.11, t, 420);
    }

    // Arpeggio: 16th-note plucks
    const chord = ARP_CHORDS[bar];
    const arpPattern = [0, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 0, 1, 2, 1, 0];
    const note = chord[arpPattern[s]];
    this.musicTone(note, note, STEP_DUR * 1.25, 'triangle', 0.032, t, 2200);
    if (s % 4 === 2) this.musicTone(note * 2, note * 2, STEP_DUR, 'sine', 0.015, t);

    // Kick: four-on-the-floor
    if (s % 4 === 0) {
      this.musicTone(135, 42, 0.16, 'sine', 0.2, t);
    }

    // Hi-hats on off-beats
    if (s % 4 === 2) {
      this.musicNoise(0.045, 0.028, 'highpass', 7500, t);
    }
    if (s === 7 || s === 15) {
      this.musicNoise(0.03, 0.016, 'highpass', 8500, t);
    }

    // Snare-ish clap on 2 and 4
    if (s === 4 || s === 12) {
      this.musicNoise(0.11, 0.055, 'bandpass', 1700, t);
    }
  }

  dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
