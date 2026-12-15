# NEON VANGUARD

A neon top-down arena survival shooter for the browser, built with TypeScript, Vite and PixiJS (WebGL).
Every texture is generated procedurally at boot and all sound — including the 112 BPM synthwave soundtrack — is synthesized live with WebAudio. No external assets.

## Run

```bash
npm install
npm run dev      # start the dev server
npm run build    # typecheck + production build into dist/
npm run preview  # serve the production build
```

## Controls

| Action        | Input                               |
| ------------- | ----------------------------------- |
| Move          | `WASD` / Arrow keys                 |
| Aim           | Mouse                               |
| Fire          | Hold Left Mouse / `Space`           |
| Phase Dash    | `Shift` / Right Mouse (brief i-frames) |
| Nova Blast    | `E` / `Q` once the meter is full    |
| Pause         | `Esc` / `P`                         |
| Mute          | `M` (or the SND button)             |
| Start / Retry | `Enter` or on-screen button         |

## Gameplay

- Endless waves with escalating enemy mixes. Every 5th wave spawns the **WARDEN** boss, which enrages at 50% health.
- **Enemies**: Grunts (hex chasers), Darters (fast weavers), Shooters (ranged strafers), Tanks (beefy, split into two minis on death).
- **Combo**: chain kills within 3 seconds to raise your score multiplier (up to x10). Taking a hit resets it.
- **Energy shards** fill the Nova meter; a full Nova unleashes a screen-clearing blast that damages enemies and erases enemy bullets.
- Repair pickups restore 1 hull point. You have 5 hull. Best score is saved locally in `localStorage`.

## Tech notes

- PixiJS v8 WebGL renderer, DPR capped at 2 for sharp rendering without wasting fill rate.
- Pooled bullets, enemy bullets, enemies and pickups — no per-frame allocations for entities.
- Up to 1500 preallocated GPU particles in a `ParticleContainer` with additive blending, plus pooled shockwave rings.
- Game logic is separated from rendering/HUD layers (`src/game.ts`, `src/fx.ts`, `src/ui.ts`, `src/textures.ts`, `src/audio.ts`).

Source layout:

```
src/
  main.ts        bootstraps Pixi, wires UI/audio/game, runs the ticker
  game.ts        simulation: player, enemies, boss, bullets, waves, pickups
  defs.ts        tuning constants, entity types, enemy definitions
  textures.ts    procedural canvas texture generation
  fx.ts          particle + shockwave pools
  audio.ts       WebAudio SFX synth and music scheduler
  input.ts       keyboard/mouse state with edge detection
  background.ts  scrolling grid, nebula field, vignette
  ui.ts          DOM HUD, overlays, banners, reticle
  style.css      HUD and overlay styling
```
