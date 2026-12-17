# Neon Vanguard — progress

Last updated: 2026-12-17

Use this file for handoffs. After each feature, update its status, checks actually run and remaining work. The linked plans describe design intent; proposed numbers are not necessarily live values.

## Implemented

- **Secondary menus:** Endless separates Classic from Evolved ship selection. Flight Log has Overview, Records, Medals, Archive and History. Settings groups controls by category, with testing under Profile & Data → Developer tools. Freestyle has four preset cards, a ship preview, advanced options and a persistent launch button. Challenges shows the daily countdown, rewards and Boss Rush lineup. Career has a five-sector map, Hangar has expandable ship details, and Results shows score, medals, credits and the next ship's price and mission. Leaving flight clears its overlays and returns to the correct briefing.
- **Menu checks:** Production build passed. Tested desktop and phone layouts in Firefox, keyboard tab selection, pause Settings, mission locks, Freestyle presets, challenge launches, Classic restart and Hangar return. Cleared First Light for 5,000 points, 150 CR and two stars; verified the Kestrel offer, next mission, history and reduced-motion defeat screen.

- **Combat background:** Sector-colored nebulae and a slow starfield replace the scrolling grid, planet, scanlines and pulse effects in flight. The frame follows the playable bounds. Menus retain the docking backdrop. Production build passed. Checked Classic and Career in Firefox, including a 4:3 resize and a frozen sky with Reduce Motion enabled.
- **Home:** Career launch stays visible when navigating. The ship opens the Hangar. Four destination cards and two quick-play shortcuts replace the changing side panel. Verified the production build, desktop and phone layouts in Firefox, and all ten navigation and launch actions.
- **Hangar:** All six Q demos restart on selection. Corrected exhaust alignment, layering, target spacing, hit timing and loop transitions. Verified the production build and inspected all six previews in Firefox.
- **[Ship skills](SHIP_SKILLS_PLAN.md):** Vanguard — Starbreaker, Kestrel — Flashwire, Bastion — Siege Ram, Specter — Deathmark, Hive — Arc Foundry, Eclipse — Binary Crush. The shared Phase Dash remains. Preview checks do not establish live Q balance.
- **[Ship balance](SHIP_BALANCE_PLAN.md):** Vanguard and Specter retained as benchmarks. Kestrel gains a third needle at 95% speed. Bastion fires longer-range flak with an explosive center. Hive drones focus Beacon marks and fire faster. Eclipse heavy orbs scatter six fragments; every third main hit adds direct damage. Verified all six primary-fire simulations in Firefox, including the speed threshold, splash, drone focus, Resonance and Split Echo.
- **[Career progression](GAME_DESIGN.md#unlock-route):** Vanguard starts free. The other five ships require a specific mission clear and a Hangar purchase. Testing unlocks default off. Existing ownership and banked choices are honored; new clears grant no choices. Loans remain free. Verified the production build, locked Hangar and mission link in Firefox, and simulated all 20 mission settlements, purchases, insufficient funds, duplicate purchases and legacy saves. Base first clears pay 2,800 CR; all five ships cost 2,100 CR before refits.

## Next checks

- [ ] Playtest all six stock ships against moving enemies, swarms, a Guard mission and bosses. Compare clear time, hull lost and how often Q makes a difference. Record results before further balance changes.
- [ ] Try a fresh Career with normal refit spending. Check whether each new ship feels worth its price and whether any milestone requires unwanted grinding.
- [ ] Check live Q interactions with specializations, cooldowns and reduced effects using the [skill playtest gates](SHIP_SKILLS_PLAN.md#playtest-gates).

## Planned, not implemented

- [Online multiplayer](MULTIPLAYER_PLAN.md): two-player co-op, 1v1, 2v2 and 3v3. Start with the shared simulation, then private duels. Account sign-in is a separate integration.

## Verification setup

Run `npm run build` for TypeScript and production bundling. For visual checks, run `npm run dev` from the repository root and open the printed URL with `__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia firefox`. Prefer Firefox because of reported Chrome WebGL issues.
