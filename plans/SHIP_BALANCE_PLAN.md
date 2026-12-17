# Ship balance plan: make every unlock easier to kill with

**Start with Eclipse.** Keep the big magenta orb, but put two smaller, individually aimed orbs between heavy shots. A miss should cost a fraction of a second, not leave the player waiting while a Darter crosses the screen.

Scope: primary fire and the passives, cores and specializations that interact with it. No Vanguard nerf, Classic changes, new controls, unlock gates or purchases. Values below are proposed starting points, not playtest results.

## What happens now

Stock, held fire, normal simulation speed, no pickups or augments. The engine checks cooldowns at 60 Hz and resets the timer after each shot, discarding any overshoot. That makes the actual gap longer than the configured interval. Rates below are calculated from the code, not the rounded Freestyle display.

| Primary | Configured interval | Gap between aimed shots | Shots/s | Speed (units/s) | Direct damage/shot | Ideal direct DPS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Vanguard · Pulse | 105 ms | 7 ticks / 117 ms | 8.57 | 980 | 1 | 8.57 |
| Eclipse · Flux today | 360 ms | 22 ticks / 367 ms | 2.73 | 720 | 3 | 8.18 |
| Eclipse · proposed Flux | 162 ms | 10 ticks / 167 ms | 6.00 | 980 | 3, 1, 1 repeating | 10.00 |

Vanguard gets **over three chances to correct aim** in the time Eclipse gets one. Even with perfect aim, Eclipse does slightly less sustained damage to a lone target. Its 1.7 splash and third-hit Resonance both exclude the enemy struck. They help against a pack, not a lone survivor. A 1 HP Darter wastes two points of a heavy hit, and a miss produces no splash at all.

For example, miss a Darter, then aim correctly at one 360 units from the muzzle. Ignoring movement, collision radii and tick rounding of travel, the next hit arrives after roughly **0.87 s today, 0.53 s with the proposal, 0.48 s on Vanguard**. The important change is how fast the player can recover, not just the damage number.

**Progression constraint:** Eclipse is last in the Hangar, not a guaranteed last unlock. Each choice from 1–03 through 4–04 can buy any remaining hull. Drive, Systems and Reactor improve movement, skill recovery and charge, not primary fire. Make each ship better than Vanguard at a recognizable job from its first stock flight. Don't tie strength to roster position or require a core to make a primary usable.

## First change: Eclipse · Flux

| Time from first shot | Orb | Direct | Splash damage / radius | Collision radius |
| --- | --- | ---: | ---: | ---: |
| 0 ms | Heavy | 3 | 1.7 / 90 | 9 |
| 167 ms | Light | 1 | 0.5 / 55 | 6 |
| 333 ms | Light | 1 | 0.5 / 55 | 6 |
| 500 ms | Heavy; repeat | 3 | 1.7 / 90 | 9 |

- **Aim each orb when it leaves the ship.** No locked burst or queued shots after release. Use the existing primary volley count; start heavy on a new flight and resume the sequence after a tap, pause or target change. Repeated taps must not yield heavy-only fire.
- **Keep travel predictable.** Both sizes move at 980 units/s on the aim line. Reduce lifetime from 1.65 to 1.21 s to keep roughly the current 1,188-unit reach. Give the heavy orb a bright ring and stronger impact; keep light trails short enough to see incoming fire.
- **Preserve useful breakpoints.** A heavy still kills a base Shooter (3 HP). Either light kills a Darter. Two lights kill a Grunt (2 HP), and a heavy splash plus one light splash clears neighboring Grunts in the overlap.
- **Limit bonus damage.** Count each direct main-orb hit toward Resonance on that enemy. Keep its 0.9 damage / 58 radius and exclude the victim. Let only heavy orbs trigger Chain Reaction, once per impact. Collapse keeps its heavy 2.3 / 60 splash; use 0.7 / 37 on lights. Orbit and Gravity Knot stay unchanged.
- **Keep Split Echo predictable.** Every fifth main shot duplicates the current size at half damage and 70% splash radius. It neither advances the cycle nor creates another chain or Resonance stack. Check this explicitly: today Eclipse's extra orb also uses the primary damage source.

## The other five ships

Keep the first comparison against **unchanged Vanguard**. Test each candidate separately after the Flux pass; don't apply a blanket damage multiplier.

| Ship | Where it should win | First tuning pass | What to check |
| --- | --- | --- | --- |
| Vanguard · Pulse | Consistent tracking at any range | Keep the single 1-damage shot, 105 ms setting and Overdrive. | Reference for recovery, clear time and visibility. |
| Kestrel · Needles | Strafing across fast targets | Keep both 0.68 shots. Tighten stationary half-spread from 0.14 to 0.045 radians; retain 0.035 at speed and 0.025 for Dogfighter. | At 300 units the current pair passes about 42 units either side of center. Aim directly at a Grunt and verify the new pair connects without needing full speed. |
| Bastion · Flak | Clearing a close crowd without losing a retreating target | Keep five pellets. Extend only the center pellet from 0.42 to 0.80 s and raise its damage from 0.65 to 1. Keep the outer fan short. | A centered shot can finish a distant Darter. Breach still adds two outer pellets; Siege still adds its separate piercing slug. |
| Specter · Lance | Clearing lined-up targets without a punishing miss | Try 0.34 s instead of 0.45 s, 3.4 damage instead of 4.2, radius 9 instead of 7. Keep pierce and Ambush. | Stock still one-shots a Shooter. Check Prism's damage penalty, Needle's pierce limit and the delayed Refraction shot against a moving line. |
| Hive · Beacon | Finishing enemies while the pilot switches targets | Keep 105 ms marking rounds and two stock drones. First test reducing the idle target-search delay from 80 to 40 ms, not increasing drone damage. | Verify both drones acquire a new nearby enemy promptly after a kill. Only change the delay if it measurably improves cleanup. |

## Implementation order

1. Capture the stock comparisons below before changing values. Use `src/content/ships.ts` for ship tuning and descriptions; keep the timing calculation consistent with `src/run/planner.ts` and `src/run/engine.ts` (`step`, `fireCooldownMax`, `firePrimary`). Don't change the shared cooldown algorithm to fix one ship.
2. Implement Flux first. Check `resolveCollisions`, `damageEnemy` and pooled bullet reset for direct hits, splash exclusions, bonus shots and chains. Reuse the pooled orb visuals. Verify the Eclipse targets before tuning another ship.
3. Apply the other candidates one hull at a time. Keep only changes that improve their stated matchup. Update Hangar and Freestyle to distinguish aimed volleys/s from projectiles per volley; show the heavy/light rhythm, not just the reciprocal of the configured interval. Keep live descriptions and `GAME_DESIGN.md` in sync with accepted values.

## Playtest and acceptance

Start `npm run dev`, then launch Firefox with `__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia firefox` and open the Vite URL. Use Freestyle loan ships, rank 0/0/0, normal speed and cooldowns, cores off where available. No Q, E or dash damage in the primary comparison. Repeat each moving scenario with the same three sandbox seeds (`fleet-1`, `fleet-2`, `fleet-3`) before and after; compare medians, not a single best run. Spread and drone timers still use randomness.

| Test | Pass condition |
| --- | --- |
| Target Range · hold for 10 simulated seconds from the first launch, excluding the endpoint | 60 stock Flux launches: 20 heavy, 40 light. No gap above 10 normal ticks. Release immediately after a heavy, re-aim, then resume: the next orb is light and follows the new aim. |
| Custom · Darters only, wave 1, one wave, density ×1 | Deliberately miss and re-aim. Eclipse's median time from miss to next kill is within 15% of Vanguard's and at least 25% shorter than old Eclipse's. Time from launch, not the dummy's first-hit timer. |
| Swarm · Grunts + Darters, wave 1, one wave | Eclipse clears at least 15% faster than Vanguard without Gravity Knot. Record clear time and hull lost. Verify enemy shots remain readable under continuous fire. |
| Custom · mixed Grunts, Darters, Shooters and Tanks | No unlock takes more than 10% longer than Vanguard to clear. Each must also beat Vanguard in its intended matchup above. Test Hive on live enemies: drones ignore the range dummy. |
| Boss Lab · Warden, phase 1 | Compare sustained single-target damage over equal active windows at each ship's intended range, including drones. Keep it within roughly 15% of Vanguard as in the fleet design. Check the full kit separately with cores and specializations in supported modes. |
| Regression | Run `npm run typecheck` and `npm run build` after implementation. Check Classic Vanguard, fire toggle, pause/resume, Split Echo, Chain Reaction, shield blocks and pooled bullets after a restart. |

**Tuning decision:** proposed Flux has a perfect-hit ceiling 16.7% above Vanguard, slightly above the realistic-damage target. If it also exceeds the boss limit in play, try a 170 ms setting (11 ticks, 9.09 ideal DPS) before lowering damage below the one-hit thresholds. If only swarm clears are too strong, reduce light splash radius first. If moving enemies still feel hard to catch, improve light-orb speed or collision radius before adding more damage.
