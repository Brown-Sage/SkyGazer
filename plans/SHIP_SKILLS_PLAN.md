# NEON VANGUARD — six signature Q skills

**Design test:** hide the ship, mute the sound and remove the colors. A player should still recognize which Q just went off by the shape of the attack and what it did to the enemies.

Keep **Phase Dash exactly as it is**. No new key, dash requirement, primary-fire rebalance or E replacement. Classic keeps Q as its alternate Nova input. These are proposed PvE values for playtesting, not measured results.

## Why change Q?

The current skills already do damage. The problem is that Repulsor, Afterimage, Veil, Anchor and Gravity Knot all finish with variations of the same circular explosion. Kestrel waits 2.5 seconds for its hit, Specter can interrupt held fire, and Eclipse's pull-then-pop looks much like a smaller Singularity. The Hangar's looping demo is a generic expanding aura.

Give every ship a different reason to press Q **right now**. Keep existing base cooldowns for the first comparison. A stock Shooter has 3 HP, a Raider 4 and a Tank 12. Aim for a clear small-enemy kill on the opening attack and a heavy payoff for good placement or timing, without needing a pickup.

| Ship | New Q | Best moment to press | Base cooldown |
| --- | --- | --- | ---: |
| Vanguard | **Starbreaker** | You're surrounded, with more enemies just outside your reach | 6 s |
| Kestrel | **Flashwire** | A pack is chasing you across the arena | 5 s |
| Bastion | **Siege Ram** | A firing lane is full of incoming shots | 7 s |
| Specter | **Deathmark** | A priority enemy is hiding behind the swarm | 6.5 s |
| Hive | **Arc Foundry** | Enemies are streaming through a choke point | 6 s |
| Eclipse | **Binary Crush** | Two groups are closing in from opposite sides | 6.5 s |

## 1. Vanguard — Starbreaker

**Break out, then hit back.** Keep the instant emergency save, but make the shockwave break into seeking fragments instead of fading away like a small Nova.

- On press, deal **6 damage** within 175 units of the ship, shove surviving normal enemies outward and erase hostile shots within 195. No charge-up.
- At 0.15 s, the outer ring fractures into **eight shards**. Each flies at a nearby target within 480 units for **3 damage**. Prioritize distinct targets, then allow a second shard per target. Lock once at launch; unused fragments burn out harmlessly. One enemy can take at most **12** from the whole cast.
- **Look and sound:** a cyan glass shell snaps open into eight bright wedges. The wedges bend toward their targets, leaving thin comet tails and sharp star-shaped impacts. One low kick, then a quick rising sequence of glass notes.
- **Why not E?** Nova clears a much larger area immediately. Q opens a small safe pocket and picks off scattered survivors beyond it.

## 2. Kestrel — Flashwire

**Draw the explosion by flying.** Drop a taunting afterimage, then use normal movement to stretch a live wire across the pack. The ship never moves on its own.

- On press, leave a decoy at the starting point. Its ignition deals **4 damage** within 95 units. For **1.5 s** a taut line connects it to the moving ship. Normal enemies chase the decoy; existing attacks keep their warned direction.
- Sweep the moving line between simulation steps. The first time an enemy touches its 24-unit half-width, deal **5 damage** and leave a visible spark on it. Crossing repeatedly cannot stack hits.
- At expiry, the wire snaps. Each surviving sparked enemy takes **3 more damage**. The decoy bursts for **7 damage** within 175 units and clears shots there. Apply only the larger finishing hit to a target inside both effects. A stationary pilot still gets the decoy blast. A dash moves the endpoint normally; it neither starts nor resets Q.
- **Look and sound:** lime lightning stretches between two wing silhouettes, grows brighter under tension, then breaks into a row of staggered diamond explosions. A climbing engine whine cuts to a whip crack. Skywrite remains the three-lane E attack.

## 3. Bastion — Siege Ram

**Turn a shield into a moving wall of destruction.** The satisfying moment is watching incoming shots light up the shield, then firing the entire shield down a lane.

- Open with the current **4-damage** forward slam. Keep the directional shield for **3 s**. Each blocked hostile shot lights one of four armor plates, up to four. Shots erased by the opening slam do not count.
- Tap Q again after 0.25 s to launch early, or let it launch automatically at expiry. Use the shield's facing at release. The ship stays put. The wall travels **650 units in 0.5 s**, clears shots in its path and hits each enemy once for **8 + 1 per lit plate**. Empty shield still hits hard. No second cooldown.
- **Fortress:** retain five seconds and limited turning. **Breach:** retain the narrower shield and narrow the launched wall proportionally. Show the actual width before release.
- **Look and sound:** four amber hex plates lock into place with metallic clanks. On release, the wall tears loose, carving two parallel scorch trails and punching out a slab of sparks at every impact. Citadel remains the stationary team-sized shelter.

## 4. Specter — Deathmark

**Choose a target and shatter it from within.** Replace the close-range exit blast with a remote execution. No need to fly into a crowd or release the fire button.

- On press, select the valid hostile nearest the cursor within 120 units. Favor the pointed-at boss part over its parent. No lock means a hollow reticle and **no cooldown spent**. Deal **4 damage** immediately, sever an attached Leech and leave a violet mark.
- Phase out of enemy targeting for up to **1.2 s**. Existing shots still hurt after the current brief entry protection. Primary fire continues normally; the first direct primary hit on the mark triggers the finish early. Otherwise it fires automatically at expiry. Finishing ends the veil.
- The target takes **8 additional damage**. Two intersecting cuts centered on it each span 360 units diagonally. Other enemies touched take **5 damage once**, even at the crossing. If the target dies first, release the cuts at its death position immediately. Never transfer the mark to a recycled enemy.
- **Look and sound:** a thin violet reticle folds inward, the target silhouette splits along a brilliant X, then the pieces burst outward. A short moment of muffled audio ends with a crisp double slice. Zero Line remains the sustained aimable beam.

## 5. Hive — Arc Foundry

**Build a temporary electrical trap.** Give the drones a formation to defend rather than another circular blast on recall.

- On press, drive three temporary pylons into a triangle around the cursor, each 145 units from its center. Fit the whole formation inside the arena by shifting its center inward at edges. Deal **5 damage** to enemies inside the triangle once on deployment.
- For **4 s**, normal wingmates use the existing Anchor range and fire-rate bonus around the center. Every second, the pylons electrocute up to five different enemies inside for **2 damage each**. Prioritize the pilot's marked target, then the nearest threats. Never multiply hits on a lone boss. New arrivals can be struck on the next pulse.
- The last pulse folds all three edges inward, replacing the ordinary pulse with **6 damage** across the triangle, then recalls the wingmates. **Command** extends the formation to six seconds. **Escort** and **Replication** add drones, not extra pylons or pulses. Cloudburst assault drones stay independent.
- **Look and sound:** three mint pillars land with distinct mechanical beats. Branching arcs visibly connect each struck enemy. At recall, the triangle collapses into a white-hot point with a deep electrical snap. Keep the interior transparent.

## 6. Eclipse — Binary Crush

**Smash two sides of the screen together.** Instead of placing a second miniature black hole, close two enormous gravity jaws across the cursor.

- Lock the cursor and aim direction on cast. Place two crescent fronts **240 units to either side** of the cursor, perpendicular to aim. Each spans 300 units along the aim direction. Show their path and the center seam immediately. Clip the path at walls rather than moving the seam off the target.
- The fronts sweep inward over **1 s**, dealing **5 damage once per enemy** on contact and dragging normal enemies toward the seam. A target already on the seam takes the opening hit immediately. Bosses take the damage but never move.
- At collision, detonate the full 300-unit seam in a **100-unit-wide strip** for **8 damage**, clearing hostile shots in that strip. A target touched by both fronts still takes at most **13** total. **Orbit** widens the starting separation by 30% and shortens the sweep by 0.5 s; **Collapse** stays specific to Flux splash.
- **Look and sound:** opposing magenta crescents distort their own trails. Two descending tones converge into a single bass hit as a bright crack runs the length of the seam, throwing debris sideways. Singularity keeps its sustained circular pull and bullet consumption.

## Shared implementation rules

1. **One cast, one owner.** In `src/run/engine.ts`, separate Q hit resolution from `skillDetonate` presentation. Track cast ID, phase, owner, hit IDs and expiry. Route damage through the existing skill source. Resolve normal armor, boss gates and vulnerable parts; never bypass immunity, score twice or count a Q kill as an E hit. Do not use a visual particle as a hitbox.
2. **Keep controls predictable.** Start recovery on a valid cast. Preserve Systems, Flywheel and the 35% reduction cap. Only a fresh skill press can release Siege Ram. While a skill is active, never start a second copy, even with instant cooldowns. Show active time and recovery separately; show `RELEASE` with the bound key for Bastion. Clear pending effects on death, restart, Boss Rush cleanup and exit. Pause freezes progression.
3. **Make the impact local.** Use `src/fx.ts` and `src/audio.ts` for distinct shapes and sounds, not six recolored `nova` flashes. Allow one brief impact pause and camera kick on the biggest beat per cast, never per shard or target. No global simulation pause online. Respect shake, reduced flashes, reduced motion, contrast and effects density. Draw danger warnings, hostile shots and the player core above decoration. Thin particles first, never gameplay outlines.
4. **Show what players are choosing.** Update `src/content/ships.ts`, skill descriptions, affected specialization text, the HUD and pause summary. Replace the shared Hangar aura in `src/app/App.ts` with six short silent loops against target silhouettes, including locked previews. Demonstrate the payoff, not just startup. Keep previews separate from live combat.
5. **Preserve adjacent systems.** Keep the [primary-fire plan](SHIP_BALANCE_PLAN.md) independent. Once accepted, update the fleet table in the [game design](GAME_DESIGN.md) and the skill adaptations in the [online plan](MULTIPLAYER_PLAN.md). PvP needs its own damage tuning and visible escape windows. Never redirect human aim, pull allies, or let six simultaneous casts stack screen flashes.

## Playtest gates

Compare current and proposed skills on stock ships with cores off and matching Freestyle seeds. First isolate Q, then add normal fire and movement. Record kills per cast, single-target damage, hull lost and time to first hit. Numbers above are starting values, not a reason to keep a skill that feels weak.

| Ship | Must demonstrate before accepting |
| --- | --- |
| Vanguard | Break a surround and kill a distant Shooter with a shard. A lone Tank cannot absorb all eight shards. |
| Kestrel | Cut through a chase pack without dashing. Test stationary use, repeated crossings and a dash across the wire in one update. |
| Bastion | Release empty and fully charged shields; test early release, automatic release, held Q, Fortress turning and Breach width. |
| Specter | Mark a moving target while holding and toggling fire. Test no target, death on first hit, boss part destruction and automatic expiry. |
| Hive | Catch late arrivals, deploy at all four corners and verify pulse counts with Command, Escort, Replication and Cloudburst. |
| Eclipse | Catch two separated packs. Check a stationary boss on the seam, an edge cast, Orbit timing and overlap with Singularity. |

Run Swarm, a Guard mission and Boss Lab for each hull. A pilot should recognize all six skills with colors removed, see incoming danger through every finisher and still have a reason to save E for a bigger fight. Check instant cooldowns, pause/retry, remapped keys and Classic. After implementation run `npm run typecheck` and `npm run build`; playtest in Firefox with `__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia firefox` and profile crowded scenes against the existing 60 fps target.
