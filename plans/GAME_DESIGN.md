# NEON VANGUARD — game design & implementation blueprint

**Design target:** a single-player desktop browser arcade game. This is a specification for the next version, not a description of features already built. Numbers are starting values for playtesting, not measured balance. The current build is the reference for handling, impact, sound and Classic rules.

## 1. The game in one flight

You pilot the last working launch bay on a network of dark orbital stations. Each station you bring online lights another part of the star map, recovers a ship design and changes what you can fly next. The system's defense network, the Choir, thinks you're the intruder.

**The promise:** pick a ship that changes how you move through danger, then choose what kind of flight you want. Ten minutes to advance the campaign, two minutes to test a ridiculous build, or one more attempt at your best score. No energy tickets, waiting for repairs, mandatory daily chores or paid power.

Three decisions should carry the game:

- **In the hangar:** which ship and specialization suit this mission? A defensive hull can hold a relay; an interceptor can race between nodes. Both can win.
- **In the arena:** do I spend my dash to grab my ship's power-up, or save it to dodge the next attack? Do I spend my ultimate on this swarm or take it into the boss phase?
- **After the flight:** continue the route, refit the ship, chase a missed medal, or take the new ship straight into a different mode.

Keep the original pleasures: immediate mouse aim, free movement, readable neon silhouettes, a forgiving first wave, a three-second combo clock, a spectacular release at full charge and a fast retry. Never make the player navigate the hangar again just to retry.

## 2. Home is the launch bay

Boot straight to **Home**, not a title prompt, login, auto-start or tutorial. The selected ship floats over an animated docking grid with its thrusters idling. Stations restored in Career light up in the distance. The ship itself opens the Hangar. Keep the playable world quiet behind menus; no real enemies, gunfire or simulated run.

| Area | Contents and behavior |
| --- | --- |
| Top bar | NEON VANGUARD, pilot callsign, Credits, sound toggle, Settings. First launch uses a local default callsign, no form. |
| Left navigation | Career, Freestyle, Endless, Challenges, Hangar, Flight Log. Label and icon together. Career and Freestyle always visible, never buried in a carousel. |
| Center | Large live preview of the selected craft, its name and role, **Change ship**. Preview changes with loadout and livery. |
| Right | Context card for the focused destination: mission objective, best result, daily rule or locked requirement. On first visit show **01 · First Light**, expected duration and **Launch Career**. Returning pilots see **Continue 2–03** or **Replay finale** after completion. |
| Footer | **Quick flight: Classic** launches the original game immediately. Show current key hints and local-save status. |

Home navigation changes the context card on focus, never starts a run on hover. Enter activates the focused control, Escape goes back one level, Tab/arrows navigate, mouse works everywhere. Restore focus and scroll on return. No global Enter shortcut firing through a dialog. Narrow windows stack the preview above the card and allow scrolling; do not shrink labels to fit.

**Destinations**

- **Career → sector map → mission brief → Launch.** Brief shows primary objective, both optional medals, threats, payout, equipped ship and refit shortcut. Continue selects the first incomplete mission. A completed mission stays replayable. Show locked stations and exactly how to reach them.
- **Freestyle → sandbox setup → Fly.** Presets first, detailed switches second. Remember the last setup separately from Career.
- **Endless → Classic or Evolved.** Play Classic immediately or choose an owned ship for Evolved. Expand Flight rules for the scoring and credit conditions.
- **Challenges → Daily Signal or Boss Rush.** The countdown resets at midnight UTC. Show today's reward, boss lineup, personal bests and Career unlock requirement.
- **Hangar → Fleet / Refit / Paint / Test Flight.** Show all six silhouettes, including locked ships. Compare speed, hull, dash and actual fire pattern, not an opaque power rating. Show a short looping demonstration of the selected ability and its button. Test Flight borrows the previewed ship and returns here without changing the equipped ship.
- **Flight Log → Overview / Records / Medals / Archive / History.** See personal bests and recent flights, compare ships, check medals by sector, discover enemy portraits and tactics, or review the last 20 results.
- **Settings → Audio / Controls / Gameplay / Display / Accessibility / Profile & Data.** Export, import, reset and developer tools are available outside flights only. Open Developer tools under Profile & Data for temporary testing unlocks.

### A first session to design around

Home shows the cyan Vanguard. The pilot launches First Light with one click. A movement hint fades when they move; the first few Grunts teach aiming. A marked lane teaches dash before it becomes dangerous. A guaranteed core shows what a power-up does. A dense final formation and guaranteed charge let the pilot use Nova without rationing it. Hints disappear on success, are skippable, and never block the clock with a modal. Results show the restored relay, **120 Credits** and the first affordable refit. One click continues, another opens Refit. After three missions, the pilot can choose a second ship. Anyone can instead go directly to Classic or borrow all six in Freestyle.

## 3. Flight modes

| Playlist | Session and objective | Equipment | Rewards and records |
| --- | --- | --- | --- |
| Career | 20 authored missions, typically 3–8 min each; restore five stations | Owned ships, permanent refits, signature cores | Credits, ship licenses, medals, mission times and scores |
| Freestyle | Open sandbox, custom finite waves or endless; choose the pressure | All ships and refits on loan, optional assists | Session stats only; no progression, unlocks or records |
| Endless · Classic | Original survival until death; Warden every fifth wave | Original Vanguard, no new systems affecting play | Original local best, no economy |
| Endless · Evolved | Survival with a changing build; boss every fifth wave | Owned ships, permanent refits, signature cores and run-only augments | Per-ship best wave and score; milestone Credits |
| Boss Rush | Five bosses in order, one life, fastest clear | Any ship on loan at stock strength; signature cores | Clear time by ship, first-clear paint |
| Daily Signal | One shared UTC-date challenge, five waves ending in a boss | Fixed loan ship, stock stats, one modifier, fixed seed | Best local score per date, one reward per date |

All playlists except Boss Rush are available immediately. Boss Rush unlocks on completion of Career. No account or backend. Daily uses the device's UTC date; it is a friendly local comparison, not verified competition.

### Freestyle should feel like a toy box

Preset buttons: **Target Range** (stationary damage dummy, incoming damage off, instant reset), **Swarm** (Grunts and Darters at double density), **Boss Lab** (pick any boss and starting phase), **Custom**. Warn before showing undiscovered boss names. Controls: arena, ship, temporary refit, enemy roster, starting wave 1–50, length 1/3/5/10/endless, density 0.5–2×, enemy speed 0.5–1.5×, hull damage on/off, normal/instant cooldowns, normal/infinite ULT, core drops on/off, optional seed. Boss Lab replaces wave options. Disable impossible combinations with a reason; a normal wave needs a non-boss enemy. Density never bypasses pool limits. Pause → Edit Rules restarts with the revised setup. Range shows sustained damage over the last five seconds, hits and time to kill; reset clears all counters. Borrowed equipment never leaves the sandbox.

### Endless should serve two audiences

**Classic** is a compatibility contract: keep current movement, fire, enemy order/scaling rules, Warden cadence, shard gain, repairs, combo, score and both original Nova keys. Keep the old best. No new core, skill, passive, refit, draft or extra HUD slot. It is the control group for feel, not a tutorial.

**Evolved** rotates through the five sector bosses in campaign order, then repeats with harder support waves. After clearing waves 3, 6, 9… freeze combat and offer three different run-only augments. Never interrupt a boss; if both events coincide, resolve the kill and drops first. Pick one or skip. First offer always includes a survival option. No duplicates at cap. If fewer than three are legal, fill with one-time repair or charge options; if full on both, permit skipping. Examples:

| Augment | Per pick | Cap |
| --- | --- | --- |
| Slipstream | Dash leaves a 1 s slowing trail | 1 |
| Recycler | Every 12th shard repairs 1 hull | 1 |
| Capacitor | +10% shard charge | 2 |
| Hot Start | +1 s signature core duration | 2 |
| Split Echo | Every fifth primary volley fires one extra half-strength shot. Eclipse duplicates the current orb size at half damage and 70% splash radius, without adding Resonance or Chain Reaction | 1 |
| Dead Calm | +0.5 s combo grace | 2 |
| Flywheel | −8% skill cooldown | 2 |
| Reinforced Frame | +1 maximum and current hull | 2 |

At wave 25 and beyond, increase formation complexity and elite frequency before adding health. Cap projectile speeds and concurrent threats; do not solve difficulty with unlimited spawns. Drafts end with the run, including on retry.

### Challenge rules

- **Boss Rush:** full hull and 50 charge at launch. No normal waves. Each kill clears hostile projectiles, restores 1 hull, preserves charge, clears temporary effects and resets skills. Untimed ready gate between fights. Sum active combat time only. Death ends the attempt. No checkpoint for records.
- **Daily Signal:** choose a curated compatible ship, five-wave encounter set, boss and one modifier from the date and rules version. Examples: **Close Orbit** (smaller arena), **Crosswind** (indicated drift on loose pickups), **Double Time** (shorter spawn gaps). Same date and version give the same choices on reload. Unlimited attempts, one completion grant. Pin the date at launch across midnight. Show the seed, version and loadout on results. No claim of global ranking.

## 4. Career — the five dark stations

One linear route for the first clear. Every fourth mission is a boss. **Only the primary objective gates progress.** Each mission awards one permanent star for success and one for each optional feat achieved on a successful run. Earn feats across separate clears; never lose stars. 60 total. No grinding, level checks or required ship. A boss clear restores a station and changes the Home skyline. Briefing and debrief each fit in two lines, skippable on replay.

### Objective vocabulary

- **Sweep:** clear the listed formations, including split enemies. **Hold:** stay alive until time expires; survivors retreat. **Link:** occupy a marked ring for 4 cumulative seconds per node, in order. Progress holds when outside. Spawns continue until the last link.
- **Guard:** protect a stationary relay with 6 integrity for the stated duration. Marked raiders aim for the relay; each reaching it costs 1 integrity and disappears. Ordinary bullets and player abilities cannot hurt it. Intercepting a raider is possible with any primary. Spawn on readable lanes with at least 4 seconds to intercept. No simultaneous opposite-lane arrivals in introductory missions.
- **Hunt:** kill designated marked elites before the timer. Infinite support stopped on success, no farmable support score or shards after the authored budget runs out. **Duel:** defeat the named boss. Remaining adds and projectiles clear immediately on victory.
- Player death or destroyed required relay fails any mission. Time limits are explicit below; other times are optional. “Clean” means no hull damage, repairs do not erase hits. “Chain ×N” means reach that multiplier once. Combo clocks freeze during forced downtime in new modes. Times use active play. Briefs show live progress and the exact reason a feat was lost.

| ID · mission | Primary objective | Optional feat A | Optional feat B |
| --- | --- | --- | --- |
| 1–01 First Light | Sweep 3 formations; teach flight, core and ULT | Finish missing at most 1 hull | Hit 5 enemies with one ULT |
| 1–02 Open Channel | Link 3 nodes; introduce Darters | Under 90 s | Clean |
| 1–03 Safe Harbor | Guard 75 s; introduce Shooters | Relay intact at 6 | Chain ×3 |
| 1–04 Gatekeeper | Duel Warden | Under 120 s | Take ≤2 hits |
| 2–01 Broken Ice | Sweep 5 formations; introduce Tanks and splitters | Chain ×4 | Collect 2 cores |
| 2–02 Cold Circuit | Link 4 nodes around drifting ice | Under 110 s | Take ≤1 hit |
| 2–03 White Noise | Hunt 3 marked Shooters in 100 s | Under 75 s | Clean |
| 2–04 Refraction | Duel Prism | Break both mirrors in one exposure cycle | Take ≤2 hits |
| 3–01 Ember Run | Hold 100 s through vent pulses | Avoid all vents | Chain ×5 |
| 3–02 The Foundry | Guard 105 s against armored raiders | Relay ≥5 | Take ≤2 hits |
| 3–03 Burn Notice | Hunt 4 marked Tanks in 120 s | Under 95 s | Avoid all vents |
| 3–04 Redline | Duel Crucible | Destroy 3 vents | Under 150 s |
| 4–01 Dead Air | Link 5 nodes through gravity currents | Under 135 s | Take ≤2 hits |
| 4–02 False Signal | Sweep 6 formations with decoys | Chain ×6 | Never hit a decoy |
| 4–03 Event Horizon | Hold 125 s; alternating pull zones | Collect 3 cores | Clean |
| 4–04 Two Bodies | Duel Binary | Kill twins within 8 s of each other | Take ≤3 hits |
| 5–01 Last Convoy | Guard 135 s; mixed raiders | Relay ≥4 | Chain ×6 |
| 5–02 Severance | Hunt 5 marked elites in 150 s | Under 120 s | Take ≤2 hits |
| 5–03 Reconnect | Link 6 nodes, then sweep 3 formations | Under 180 s | Chain ×7 |
| 5–04 Silence the Choir | Duel the Choir | Under 210 s | Take ≤3 hits |

**Mission authoring constraints:** never require a random drop, ship-specific interaction or extra purchase for a medal. Script enough cores and combo targets for each feat, even on a fast clear. In First Light, provide enough clustered low-health targets for every ULT, including single-line attacks. For multi-hit ULTS count distinct enemies across the cast. All hull thresholds must be attainable by the lowest-hull eligible ship. Validate timing on stock Vanguard and the slowest ship. The ending turns the five recovered stations into a bright constellation; postgame highlights unearned medals, Boss Rush and Evolved rather than resetting the route.

### Enemies, arenas and bosses

Retain Grunt (pressure), Darter (flank), Shooter (deny a lane), Tank (splitting obstacle) and Warden. Add **Raider** (striped prow, dotted path to objective), **Mirror** (diamond projects a directional shield; flank its open side), **Leech** (tether slows movement until broken by distance or damage), and **Echo** (hollow outline mimics a formation, dissolves on contact with a shot, cannot damage or reward). Elites are marked versions of normal enemies with one visible trait, such as armor or speed, never both. Armor reduces damage, never grants immunity to a ship's primary. All non-boss control effects have a short recovery window to prevent permanent locks.

| Station / palette | Arena lesson | Boss choreography and counterplay |
| --- | --- | --- |
| Relay Zero · cyan | Open grid; lane warnings | **Warden:** retain current patterns and half-health enrage. Teach moving through gaps rather than backing into a corner. |
| Glass Belt · ice blue | Drifting ice blocks shots; lit edges show motion | **Prism:** two destructible mirrors outline reflected beam paths before firing. Break mirrors for a long exposed phase; otherwise take a shorter opening after each sweep. |
| Solar Forge · amber | Vents flash then pulse; safe gaps stay visible | **Crucible:** armored ring opens after a slam. Shoot three vent nodes to cancel the next pulse and extend the opening. Nodes return on the next cycle. |
| Gravity Well · violet | Arrows indicate temporary pull fields | **Binary:** two ships alternate chase and ranged attacks; a warned tether sweeps between them. The survivor accelerates. Show both health bars. |
| Crown Array · white/gold | Alternating previous hazards, never all at once | **Choir:** phase 1 repeats learned patterns, phase 2 adds destructible emitters, final third rotates a ring with two clear exits. End on a short, exposed damage race with repeating safe gaps, not a forced death timer. |

In boss arenas with few kills, emit energy at phase changes and periodically from breakable side targets. Every ship must be able to charge an ULT without adds. Bosses ignore forced displacement, hard stun and time freeze; convert control into a brief damage opening instead. Health gates absorb excess damage only during a clearly indicated transition; stop accepting ULT casts while there is no valid combat phase. No attack spawns on the player. Warn major hazards for at least 0.8 s, with shape plus sound. Leave an escape route at stock Bastion speed without requiring a ready skill. Visual effects never hide a live warning.

## 5. Fleet — one control scheme, six ways to fly

Each craft has a fixed **primary**, automatic **passive**, universal **Phase Dash**, one cooldown **skill**, a short signature **power-up** collected in the arena, and a charged **ULT**. No inventory wheel or extra key for pickups. Swapping craft changes the decisions, not just the damage color.

| Action | Default | Rule |
| --- | --- | --- |
| Move / aim / fire | WASD or arrows / mouse / left mouse or Space | Hold to fire; no mandatory clicking or ammunition |
| Phase Dash | Shift or right mouse | Move direction, otherwise aim. Retain existing brief invulnerability and dash feel. |
| Ship skill | Q | Available at launch. Show cooldown in seconds, then a distinct ready cue. |
| Ultimate | E | 100 charge. One press spends the full meter. Classic also accepts Q as before. |
| Pause / mute | Esc or P / M | Auto-pause on blur or hidden tab; never auto-resume. |

All hulls use the same visible collision core and base hit recovery. Larger wings are cosmetic. Speeds are world units per second. Keep the current Vanguard at 5 hull, 430 speed, 1.05 s dash recovery and a 0.105 s fire interval as the comparison point. Balance across moving targets, not only the firing range.

| Ship · silhouette | Hull / speed / dash CD | Primary and passive | Q skill | Signature core (8 s base) | E ultimate |
| --- | --- | --- | --- | --- | --- |
| **Vanguard** · cyan delta, all-rounder | 5 / 430 / 1.05 s | **Pulse:** 1-damage single shot every 0.105 s (7 ticks / 117 ms actual at 60 Hz). **Salvager:** +35% shard attraction radius. | **Starbreaker · 6 s:** 6 damage within 175 and clears shots within 195; at 0.15 s the shell fractures into 8 seeking shards (3 damage each, distinct targets first, second shard allowed, max 12 total to one enemy, 480 search range). Unused shards burn out. | **Overdrive:** +40% fire rate for 8 s. | **Nova Blast:** 390-radius blast, 16 damage, clears hostile projectiles, brief protection. |
| **Kestrel** · lime swept wings, interceptor | 4 / 520 / 0.8 s | **Needles:** twin shots with a third at full speed. **Slipstream:** moving above 75% cruise speed tightens spread and adds 15% fire rate. | **Flashwire · 5 s:** taunting decoy ignition deals 4 within 95; for 1.5 s a moving wire links decoy to ship, dealing 5 once to touched enemies and leaving sparks. Snap: sparked survivors take 3, decoy bursts 7 within 175 and clears shots there; a target in both takes only the larger hit. | **Jetstream:** each dash leaves a damaging ribbon for 2 s. | **Skywrite:** trace three parallel attack lanes along aim, then sweep through them with invulnerable echoes. Pilot stays in control at the cast point. |
| **Bastion** · amber broad hexagon, defender | 7 / 340 / 1.35 s | **Flak:** five-pellet fan with an explosive center. Breach adds two outer pellets at 0.8× pellet damage. **Plating:** after 15 s without hull damage, block one hit; recharge starts after block. | **Siege Ram · 7 s:** opening forward slam deals 4 and raises a 3 s directional shield (5 s Fortress). Blocked shots light up to 4 plates. A fresh Q press after 0.25 s or expiry launches the wall 650 units in 0.5 s for 8 + 1 per lit plate, once per enemy, clearing shots; Breach narrows shield and wall proportionally. | **Siege:** add a long-range 2.4-damage piercing center slug to each volley for 8 s. | **Citadel:** create a stationary safe dome for 6 s. Stop hostile bullets at the rim and pulse damage outward once per second. Contact and raiders still matter. |
| **Specter** · violet crescent, precision | 4 / 460 / 1.0 s | **Lance:** piercing line shot every 0.24 s (15 ticks / 250 ms actual) for 3.4 damage with 9 collision radius; stock pierces 3 extra targets and one-shots a Shooter. Prism deals −15% damage and forks after first hit; Needle deals +30% damage and pierces only 1 extra target. **Ambush:** first shot after dash deals +50%. | **Deathmark · 6.5 s:** mark the valid hostile nearest the cursor within 120 (boss parts favored), dealing 4 immediately, severing tethers and phasing out of enemy targeting for up to 1.2 s while primary fire continues. First direct primary hit or expiry deals 8 more and releases two 360-unit crossing cuts for 5 to other enemies (once each). No target spends no cooldown. | **Refraction:** each lance repeats at half strength after 0.2 s for 8 s. | **Zero Line:** a wide piercing beam follows aim for 3 s at limited turn speed. Move freely; primary pauses. |
| **Hive** · mint split hull with satellites, engineer | 5 / 385 / 1.15 s | **Beacon:** 0.78-damage marking rounds every 0.105 s (7 ticks / 117 ms actual). **Wingmates:** two stock drones focus the last enemy hit for 2 s, otherwise the nearest target; idle target search retries every 40 ms. | **Arc Foundry · 6 s:** deploy a 145-radius pylon triangle around the cursor, shifted inside arena edges, dealing 5 once inside. For 4 s (6 s Command) wingmates defend it and each second up to five inside enemies take 2 (marked target first, unique hits); the final pulse replaces the ordinary pulse with 6 across the triangle, then recalls wingmates. Escort/Replication add drones only. | **Replication:** two temporary drones join the formation for 8 s. | **Cloudburst:** six assault drones orbit the pilot for 6 s and spread attacks across nearby enemies, converging on a lone boss. |
| **Eclipse** · magenta hollow ring, controller | 5 / 405 / 1.1 s | **Flux:** one aimed orb per volley on a 0.162 s setting (10 ticks / 167 ms actual): Heavy 3 damage, 1.7 splash / 90 radius, collision 9 → Light 1 damage, 0.5 splash / 55 radius, collision 6 → Light, repeating. Both sizes travel 980 u/s for 1.21 s. Collapse makes heavy 2.3 / 60 and light 0.7 / 37. **Resonance:** every third direct main-orb hit adds 1.5 direct damage and 0.9 splash in 58 units. **Split Echo:** every fifth main shot duplicates the current orb size at half damage and 70% splash radius; it does not advance the rhythm or trigger fragments, Resonance or Chain Reaction. | **Binary Crush · 6.5 s:** lock aim and place two 300-long crescent fronts 240 either side of the cursor (Orbit 312, sweep 0.5 s). Fronts close over 1 s, dealing 5 once and dragging normal enemies to the seam; targets already on the seam hit immediately, bosses never move. Collision detonates the 300×100 seam strip for 8 and clears shots; max 13 total per enemy. Walls clip the path, not the seam. | **Chain Reaction:** only heavy orb impacts chain once to one extra nearby target within 140 units beyond the splash radius, for 8 s. | **Singularity:** pull mobs and consume bullets in a marked area for 3 s, then detonate. Bosses take sustained damage plus the detonation. |

**Power economy:** shards give 3 charge toward 100 in the baseline. Preserve repair pickups (+1 hull, capped). At full charge keep the meter ready until cast. New modes add one unmistakable hexagonal **core** pickup, rendered with the equipped ship's emblem. A core activates that ship's effect immediately; repeats refresh duration, never multiply it. First core by 30 s in ordinary play, then approximately every 40 s of combat; scripted drops override cadence. Show a warning 2 s before expiry. Spawn within accessible bounds, last 12 s, never inside active hazards. No core gives permanent currency. An ULT cannot charge itself from enemies it kills; other kills still drop shards. Never consume a skill or ULT on an invalid target or while paused. Clamp cursor targets to valid arena space.

**Tuning goals:** a normal player sees at least one ULT in the introductory mission and roughly one per minute in sustained combat. Keep stock single-target performance within about 15% across ships at their intended range, counting drones and realistic accuracy. Burst, safety, area coverage and ease of use are separate tradeoffs. No ship should excel at all four. Keep projectiles, autonomous damage and status effects attributable to their owner for score, medals and kill credit.

## 6. Ownership, upgrades and rewards

### Unlock route

Vanguard is free. Clear the listed mission to make a hull available for permanent purchase in the Hangar. A clear never spends credits or switches ships. Preview and test flights remain free. Previously owned ships and banked choices are honored; new clears do not award choices. Testing unlocks are opt-in and temporary.

| Ship | Clear | Credits | Advantage |
| --- | --- | ---: | --- |
| Kestrel | 1-03 | 200 | Twin 0.8-damage needles, plus a 0.4 center needle at 95% speed |
| Bastion | 1-04 | 300 | 0.85 outer pellets (0.65 s), 1.6 center (0.95 s) with 1.2 splash in 85 units |
| Specter | 2-04 | 400 | Piercing precision and Deathmark |
| Hive | 3-04 | 550 | Wingmates fire every ~0.34 s within 550 units; Beacon marks focus them for 2 s and shorten their interval by 20% |
| Eclipse | 4-04 | 650 | Heavy main hits scatter six 1-damage fragments; every third main hit adds 1.5 direct damage plus nearby splash |

### Refit rules

Credits are the only spendable currency. **Per ship**, buy ranks I and II in three tracks for 100 and 200 Credits respectively. Rank II requires I. Paid once, always owned. Equipping or disabling an owned rank is free; a lower rank can be selected for challenge runs. No selling, repair bills or randomized rolls. Only Career and Evolved use purchased stats. Freestyle borrows them.

| Track | Rank I | Rank II, cumulative total |
| --- | --- | --- |
| Drive | +4% cruise speed | +8% cruise speed |
| Systems | −5% Q recovery | −10% Q recovery |
| Reactor | +5% charge from shards | +10% charge from shards |

At **three purchased ranks** on a ship, unlock a free, reversible **specialization** choice for that ship. One active at a time, or stock. This is the meaningful build decision; never require buying both branches. Display the downside alongside the benefit.

| Ship | Specialization A | Specialization B |
| --- | --- | --- |
| Vanguard | **Wideband:** Nova radius +25%, damage −20% | **Focus:** Nova damage +35%, radius −20% |
| Kestrel | **Courier:** dash cooldown −20%, hull −1 | **Dogfighter:** tighter double volley, cruise speed −8% |
| Bastion | **Fortress:** barrier lasts +2 s, turn speed limited while active | **Breach:** two extra pellets, narrower defensive barrier |
| Specter | **Prism:** lance forks after first hit, primary damage −15% | **Needle:** +30% damage, pierces only one extra target |
| Hive | **Escort:** third permanent drone, weaker marking rounds | **Command:** Arc Foundry lasts +2 s, drones fire slower while following |
| Eclipse | **Orbit:** pull radius +30%, pull duration −0.5 s | **Collapse:** stronger orb splash, smaller splash radius |

Apply stock → equipped rank totals → specialization → run augments → temporary effects. Keep fractional charge and damage internally. Cap cooldown reduction at 35% and bonus fire rate at 75%; use the same resolved values in preview, HUD and combat. Removing ranks never revokes ownership or the specialization unlock. Refit is unavailable mid-flight.

### Payouts and motivation

- Career: 120 Credits per first clear, **200 instead** on boss missions, 30 per new optional star, 40 per subsequent successful clear. On the first clear the base star is included in the payout. All first clears yield 2,800 Credits before feats. A fully ranked hull costs 900. First clear buys one rank; no upgrades are required to finish.
- Evolved: 30 Credits per completed five-wave block, maximum 180 per flight. Pay reached blocks on death. Show provisional earnings in pause. Abandon/restart forfeits them with a warning.
- Daily: 75 Credits for the first successful completion of the pinned date. Boss Rush: exclusive paint on first full clear. Classic and Freestyle never pay. Failure in Career gives feedback and immediate retry, not a bonus for repeatedly dying.
- Mastery is cosmetic: per ship, earn a trail after 3 different Career clears and a livery after defeating 3 different Career bosses. Station-wide paints at 20, 40 and 60 stars. Paint never changes hitboxes or hostile colors. No XP treadmill.

**Example:** clear First Light with both feats → 180 Credits, 3 stars. Buy Vanguard Drive I → 80 left. Replay cleanly → 40 more, not another 180. Switch to a fully upgraded loan Eclipse in Freestyle → owned fleet, wallet, stars and records unchanged.

## 7. What the pilot sees and hears

- **In flight:** top left hull and temporary shield, top center current objective and progress, top right score/combo and pause. A boss bar under the objective only during a duel. Bottom center three labeled slots: Dash, Q skill, E ULT. Active core appears as a timed ring on the ship icon. Small ready ticks near the reticle are optional. Classic keeps its simpler HUD. Never show a wallet, shop or unopened rewards during combat.
- **Feedback language:** friendly effects have open contours, hostile shots have solid bright centers and dark edges, objectives use dashed outlines. A glow is not a hitbox. Warning outlines render above particles. Different shapes and audio cues for shard, repair and core. A unique short chord for ULT ready, no constant alarm at full charge.
- **Pause:** Resume first, Restart, Settings, Return to briefing/Home. Explain any forfeited progress. Show equipped abilities, run augments and objectives. On blur during draft, keep draft frozen. No actions pass through overlays. Returning to play requires fresh fire/skill input.
- **Results:** verdict and why, objective breakdown, personal best only when eligible, itemized grants, next unlock. Win prioritizes Next Mission; death prioritizes Retry. Also Change Ship, View Build and Home. Freestyle offers Adjust Rules; Boss Rush shows splits. An unchanged retry is one action. No unskippable count-up.
- **Sound:** retain the synthesized 112 BPM identity. Quiet hangar loop, add percussion under pressure and a distinct bass phrase per boss. Respect browser gesture unlock; independent music/effects gain and master mute. No duplicate music schedulers after retry.
- **Comfort:** remap controls with conflict resolution, toggle/hold fire, adjustable screen shake, reduced flashes, reduced motion, high-contrast shots, independent effects density, legible focus outlines. Accessibility visuals never affect score. Sandbox invulnerability is a rule change, not a display setting.

## 8. Software architecture for the coding model

### Starting point and boundaries

Keep TypeScript, Vite, PixiJS v8/WebGL, DOM/CSS menus, procedural textures and WebAudio. Keep one Pixi application, canvas, input service, audio engine and ticker. Do not build a second engine or copy the simulation per mode. No server, framework migration, entity-component rewrite or asset pipeline required.

Today `src/main.ts` boots and wires start/retry directly to `Game.startRun()`. `src/game.ts` owns menu state, input shortcuts, player stats, waves, collision, presentation and `nv-best`. `src/defs.ts` mixes tuning with runtime entities. `src/ui.ts` and `index.html` expose a single start overlay. The design needs three separate lifetimes: **application navigation, saved pilot profile, disposable flight**.

| Proposed owner | Responsibility | Must not own |
| --- | --- | --- |
| App shell / router | Home, map, setup, Hangar, Log, Settings, active flight and result navigation; focus and back history | Damage, payouts, individual enemy behavior |
| Content catalogs | Stable IDs for ships, abilities, enemies, bosses, sectors, missions, augments, modifiers, cosmetics; tuning and display metadata | Mutable cooldowns, live sprites, save operations |
| Profile service | Validate/migrate local data, purchases, equips, settings, one-time grants, records, export/import | Combat ticks or borrowed gear |
| Flight planner | Validate selection against mode policy and ownership; resolve immutable launch snapshot including effective stats, seed, version and allowed rewards | Changing the profile or spawning entities |
| Run controller | Start, pause, draft, resume, success/failure, teardown; own active clocks and aggregate statistics | DOM navigation and direct storage access |
| Mode rules / encounter director | Construct encounters, objectives, transitions, draft cadence, victory/failure and record category | Ship-specific firing, sprite updates or economy writes |
| Combat systems | Movement, weapons, skill/ULT dispatch, drones, effects, enemy AI, hazards, collisions, pickups, kills, score | Mode-name checks scattered through individual abilities |
| Presentation | Pixi world and pools, Home preview, procedural art, FX, audio, DOM HUD and menus. Read snapshots and react to discrete events | Awarding damage, charge, stars or Credits |
| Result settlement | Convert final facts plus pinned policy into an itemized grant and eligible record changes; commit through profile service once | Trusting UI values or recomputing a run from live menu choices |

Proposed organization: `src/app/` for navigation and boot orchestration, `src/content/` for definitions, `src/profile/` for saves and economy, `src/run/` for lifecycle, modes and objectives, `src/combat/` for ship and enemy mechanics, `src/presentation/` for views. Extract existing functions incrementally as each boundary becomes useful. These are responsibility boundaries, not a requirement to create empty folders or a file for every noun.

### Contracts that prevent mode leakage

1. **Flight request:** mode ID and variant, mission or preset ID where relevant, requested ship/refit and rules. Treat this as untrusted menu input. A mode defines allowed gear source, allowed overrides, encounter source, end conditions, progression and record policy. A Daily request cannot override its ship; Classic cannot inherit even an owned upgrade.
2. **Launch snapshot:** unique run ID, rules version, seed and date if applicable, mode, encounter plan, effective ship and ability IDs, resolved stats, objective definitions, arena bounds, modifiers and eligibility. Freeze at launch. A retry keeps the configuration but gets a new run ID; Daily retains the pinned challenge on an immediate retry, while a fresh Daily launch uses today's date. Keep a user-specified sandbox seed. Normal endless retries roll a new seed.
3. **Run state:** mutable world, timers, objectives, current phase, charge, core duration, projectiles, drones and augments. Never mutate shared catalog entries. Route all damage through one resolver with source, owner, cast ID and cause. A kill is counted once even if several effects land together. Track distinct cast hits for medals. Use stable entity handles with generation checks for pooled targets.
4. **View data:** compact reusable HUD snapshot for continuous values; discrete events for warnings, kills, unlocks, boss transitions and cues. Include optional data for relay health, multiple bosses and charge readiness. Presentation may skip particles; simulation must still resolve the hit. No per-frame DOM reconstruction, profile serialization or allocating an event object for each projectile.
5. **Final facts:** terminal reason, objectives and feat evidence, score, wave cleared vs wave reached, active time, boss splits, damage sources, ship, seed and record category. Freeze on the first terminal transition. Settlement produces the exact breakdown shown on Results. No grants from pressing Next, animation callbacks, replaying a result screen or opening a menu.

### Lifecycle and ordering

- **App:** boot → Home → destination → brief/setup → flight → results → next/retry/destination/Home. Hangar may be opened from a briefing and must return to that brief. Test Flight has its own return address. Pause and Settings are overlays on the suspended flight, not another run.
- **Flight:** prepare → active → intermission or draft → active → terminal → disposed. Pause suspends the prior phase. A draft consumes no combat time. Restart disposes before creating the next run. Quit does not generate a success or record. Dispose timers, pooled targets, status effects, pending spawns, input edges, HUD, camera shake and audio layers, not the Pixi app.
- **Tick:** consume input once → advance clocks/effects → move player and emit attacks → advance director, enemies, hazards and projectiles → resolve collisions and pickups → process deaths, splits, score and objectives → adjudicate end or next encounter → publish HUD and cues. Never advance a wave with live required splits or pending required spawns. A hold/duel may explicitly dismiss survivors. Failure takes precedence if a required relay or pilot dies on the same tick as success; otherwise a final valid action on the deadline counts.
- **Clocks:** preserve Classic timing. For new modes use bounded fixed simulation steps and interpolated presentation. Active elapsed time excludes pause, hidden tab, drafts, ready gates and menus. Use active unscaled time for timed objectives and records; simulation time for movement, ability durations and hitstop. Keep cosmetic clocks and audio scheduling separate. Do not catch up a background tab. Keep a fixed logical playfield in new record modes with scaled pointer mapping and letterboxing; window size must not change spawn distance. Keep Classic's viewport behavior.
- **Randomness:** separate seeded encounter, loot and draft streams from purely visual randomness. Same Daily version/date yields the same authored schedule and initial state, not a promise of bit-identical replay across browsers. Use normalized spawn anchors and a deterministic tie order. Never use particle draws to choose gameplay outcomes.

### Content and extension rules

- A ship definition references a visual recipe, base stats, primary, passive, Q, core, ULT and two specializations. A behavior library implements mechanics such as burst, barrier, tether, line, orbit and vortex. Add new behavior only if a combination of existing mechanics cannot express the design. Ship previews, descriptions and simulation read the same effective stats.
- A mission definition contains prerequisites, arena, encounter beats, primary objective or sequence, optional predicates, time limits, guaranteed drops, rewards and dialogue. Encounters choose from reusable formations; bosses own explicit phase transitions and telegraphs. Objective evaluators consume combat facts, not HUD strings. A new Guard mission should require no changes to weapons or routing.
- Validate catalog references, milestones, reachable prerequisites, unique IDs, legal gear, compatible augments and medal feasibility before release. Ship IDs survive display-name changes. Version balance-affecting rules and keep incomparable records in separate buckets.
- Keep the existing pooled bullets, enemies, pickups, FX and procedural texture generation. Reset every new pooled field on reuse, including piercing history, target, team and color. Bound drones, beams, hazards and chain reactions. Respect existing ceilings of 65 enemies and 300 hostile bullets unless profiling justifies change. Reserve capacity for mandatory actors; queue excess optional spawns and delay their telegraphs together. Never silently drop an objective target or render a warning for a shot that cannot exist.

### Save and recovery

Use a small versioned local profile. No live combat state in the save. Continue means the next mission, not a mid-fight restore. Keep settings, last selections and progress distinct so changing a preset cannot equip a loan hull.

| Saved domain | Contents |
| --- | --- |
| Identity and settings | Schema version, callsign, controls, audio, accessibility, tutorial hints |
| Fleet | Owned ship IDs, legacy banked choices, per-ship owned/equipped ranks, specialization, paint, selected owned ship |
| Career | Per-mission clear and feat flags, times/scores, granted milestone IDs, mastery evidence. Derive map access and stars from these. |
| Economy | Integer Credits, last settled run receipt, one-time reward flags and claimed Daily dates |
| Records | Legacy Classic best, Evolved per ship, Boss Rush splits, Daily by date/version, last 20 summaries; keep long-term reward claims independent of history pruning |
| Preferences | Last destination selections and sandbox setup; never authoritative for unlocks |

On first migration import valid `nv-best` into Classic only. Preserve existing sound preference where available. Do not erase old data before a successful write. Validate imports and schema versions; preserve an unreadable or newer save for export instead of silently resetting. Use one profile write per transaction, with a previous known-good backup. If storage fails, keep playable session state and a visible **Not saved — export** warning. Do not promise persistence in private browsing. Prevent concurrent tabs overwriting newer progress by locking writes or making secondary sessions read-only. Keep settlement idempotent: only the active unconsumed flight can settle, deduplicate its receipt and unique grants in the same transaction, and make old results read-only. A reload cannot resume or settle an unfinished run.

## 9. Build order and acceptance gates

Deliver the whole design in playable increments. **First prove the same arena can host two ships and two rulesets.** Do not build twenty missions atop the current single start button, and do not spend the first milestone rewriting all combat.

| Slice | Playable result | Gate before expanding |
| --- | --- | --- |
| 1 · Preserve | Home, working Quick Classic, pause/results/retry/Home, versioned profile and migrated best | Original handling, both Nova keys, combo, wave 5 Warden and best survive. No duplicate ticker, input or audio after retries. |
| 2 · Prove the fleet | Hangar, Vanguard and Kestrel, Target Range, Q/core/E and resolved ship HUD | Switch from loan Kestrel to Classic: original stats, art, controls and record policy restored. No leaked bullets or effects. |
| 3 · Complete a station | Career map, first four missions, Guard/Link/Sweep/Duel, results, refits and ship purchases. Include Bastion for a defensive alternative. | A fresh pilot can clear the station stock, buy an upgrade, unlock a ship, reload and replay without duplicate grants. |
| 4 · Finish the fleet and sandbox | Specter, Hive, Eclipse, full specializations and all Freestyle presets/options | All six play differently. Check drone recycling, held fire under Veil, refresh vs stacking, instant cooldowns, infinite ULT and exit isolation. |
| 5 · Finish Career | Remaining sectors, Hold/Hunt, hazards, bosses, paints, mastery, archive and ending | Every primary and optional feat attainable. Verify the 60-star route, postgame replay, final ship offer and no mandatory purchase. |
| 6 · Replay modes | Evolved drafts, Boss Rush and Daily Signal | Draft/boss overlap, death payouts, midnight retry, same-seed setup, five boss splits and separate record tables behave as specified. |
| 7 · Release pass | Full options, binding help, reduced FX, save recovery, responsive menus, sound mix and performance tuning | Complete keyboard navigation, resize/blur during every overlay, corrupt/full storage, repeated retries and maximum-density swarm on target hardware. |

**Verification strategy for the implementer:** pure rule checks for eligibility, stat composition, seeded plans, deadlines and settlement; scripted short simulations for simultaneous deaths, objective transitions and pool reuse; browser playthroughs for launch, focus, aim mapping, pause, HUD, rewards and return paths. Run the project's TypeScript/Vite build for release. Profile crowded combat at 1080p against a 60 fps target on a named reference device; reduce decorative effects before changing gameplay. Playtest each ship against a swarm, a mobile single target and a Guard mission. Compare clear rates, hull lost, ULT frequency and skill usage before tuning. A visually impressive ship nobody wants to switch away from is a balance problem.

**Scope boundary:** desktop single-player and local progression first. Multiplayer, cloud accounts, global leaderboards, mobile controls, trading and a live-service economy are not dependencies of this design. Keep them out of the initial architecture. The complete game is the five stations, six distinct ships and six playlists above.
