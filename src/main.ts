import './style.css';
import { Application } from 'pixi.js';
import { AudioEngine } from './audio';
import { Game } from './game';
import { Input } from './input';
import { createTextures } from './textures';
import { UI } from './ui';

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    resizeTo: window,
    background: 0x04050c,
    antialias: false,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    powerPreference: 'high-performance',
    preference: 'webgl',
  });

  const host = document.getElementById('app');
  if (!host) throw new Error('Missing #app host element');
  host.appendChild(app.canvas);

  const textures = createTextures();
  const input = new Input(app.canvas);
  const audio = new AudioEngine();

  let game!: Game;
  let ui!: UI;

  const toggleSound = (): void => {
    audio.unlock();
    audio.toggleMute();
    ui.setMuted(audio.muted);
  };

  ui = new UI({
    onStart: () => {
      audio.unlock();
      game.startRun();
    },
    onResume: () => game.resume(),
    onRestart: () => {
      audio.unlock();
      game.startRun();
    },
    onToggleSound: toggleSound,
    onPauseToggle: () => {
      if (game.state === 'playing') game.pause();
      else if (game.state === 'paused') game.resume();
    },
  });

  game = new Game(app, textures, input, audio, ui, { onToggleSound: toggleSound });
  ui.setMuted(audio.muted);

  // Browsers require a user gesture before audio can start.
  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  window.addEventListener('keydown', () => audio.unlock(), { passive: true });

  // Pause automatically when the tab loses focus mid-run.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'playing') game.pause();
  });
  window.addEventListener('blur', () => {
    if (game.state === 'playing') game.pause();
  });

  app.ticker.add((ticker) => {
    game.frame(ticker.deltaMS);
  });

  if (import.meta.env.DEV) {
    (window as unknown as { __NV: unknown }).__NV = { app, game, audio, ui };
  }
}

boot().catch((err: unknown) => {
  console.error('Failed to start NEON VANGUARD', err);
  const el = document.getElementById('app');
  if (el) {
    el.innerHTML =
      '<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;color:#ff8ab8;font-family:system-ui,sans-serif;font-size:16px;letter-spacing:.06em">' +
      'Unable to initialise the WebGL renderer. Please try a modern desktop browser with hardware acceleration enabled.' +
      '</div>';
  }
});
