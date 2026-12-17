import './style.css';
import { Application } from 'pixi.js';
import { AudioEngine } from './audio';
import { Input } from './input';
import { createTextures } from './textures';
import { App } from './app/App';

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
  const gameApp = new App(app, textures, input, audio);

  app.ticker.add((ticker) => {
    gameApp.tick(ticker.deltaMS);
  });

  const devHandle =
    (import.meta.env && import.meta.env.DEV) ||
    location.hostname === '127.0.0.1' ||
    location.hostname === 'localhost';
  if (devHandle) {
    (window as unknown as { __NV: unknown }).__NV = { app, gameApp, audio, input, textures };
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
