# NEON VANGUARD — online multiplayer plan

Two friends should be able to share a room code and fly together against the Choir, duel each other, or enter a team match on the same side. A full 3v3 room supports six people, each playing from their own browser.

This is a design and implementation plan, not a description of shipped features. It extends the [single-player design](GAME_DESIGN.md). Keep the current solo game playable offline. Account sign-in is a separate project; the boundary it must provide is defined below. All timings and balance numbers are starting points for playtests.

## 1. What players choose

Add **Online** to Home without changing the existing solo destinations. Show four mode cards, each with a short rule summary, player count and **Play with friends** / **Quick Play** actions.

| Mode | Seats | Objective | Where two friends go |
| --- | --- | --- | --- |
| Co-op · Duo Survival | 2 pilots vs AI | Clear four waves and the Warden together | Same squad; no other players needed |
| 1v1 · Duel | 1 vs 1 | Win three elimination rounds | Opposite sides in a private room |
| 2v2 · Wingmen | 2 vs 2 | First team to 10 eliminations or ahead at 4 minutes | Same team; find two opponents or invite them |
| 3v3 · Squadrons | 3 vs 3 | First team to 15 eliminations or ahead at 5 minutes | Same team; find one teammate and three opponents or invite them |

### Play with friends

1. **Create room** opens a private lobby with a short, expiring code, Copy invite and a visible seat list. **Join room** accepts the code or invite link. A code finds a room; it does not identify a player or reconnect them to a seat.
2. Show pilot name, ship, team, connection quality and ready status. The creator chooses the mode. In PvP, pilots can swap sides by mutual agreement or move into an empty seat. A mode change that cannot fit everyone is blocked. Changing mode, teams or ship clears affected ready states.
3. **Start** requires exactly the listed seats, balanced teams, compatible game versions and everyone ready. Lock rosters and ships, wait for all clients to load, then count down three seconds. A failed load returns everyone to the lobby, not a shorthanded match.
4. **Find remaining players** lets a private group on one side enter Quick Play together. Show how many seats remain before queuing. A room already containing opposing friends stays private. Never fill silently with strangers or bots.
5. Results show the outcome, score, individual contributions and **Rematch**, **Return to party** and **Home**. A unanimous rematch keeps teams, allows new ship picks and creates a fresh match ID. Otherwise keep premade groups together, not the whole public lobby.

### Quick Play

Match by mode, compatible rules version and region, then oldest waiting group first. Keep a party on one team. A solo pilot may queue for any mode; a pair can queue for co-op, 2v2 or 3v3; a trio can queue for 3v3. Offer a private duel instead of splitting a pair in the public 1v1 queue. Match full parties against similar groups when possible. Show wait time, region and Cancel. If a ready check fails, release the seats and return accepting groups to the queue with their original wait priority. No ranked ladder in the first release.

## 2. Match rules

### Co-op · Duo Survival

- Start with a shared 1600 × 900 Relay Zero arena, two separate ships and the existing enemy roster. Use the wave planner for four normal waves and a fifth-wave Warden. Start at 1.6× solo wave budget and 1.7× boss health; leave normal enemy health unchanged so familiar shots still finish small enemies. Stagger spawns rather than exceeding the active enemy budget.
- Enemies choose a living target at spawn and retarget on death or after a completed attack. Split pressure between pilots. A telegraphed charge or shot must keep its marked direction. Never spawn on either pilot.
- Track hull, cooldowns, drones, cores and ultimate charge per pilot. No friendly damage or ally displacement. Share score and grant both pilots shard charge from a single collection. Repairs go to the injured collector; a full-health pilot cannot consume one. Core pickups activate the collector's own signature effect.
- At zero hull, become a disabled beacon for 12 seconds. The other pilot can revive by staying within 85 units for two continuous seconds, with no new key. Show a progress ring; leaving resets progress. Restore half hull rounded up and give one second of protection. If time expires, spectate until the next wave, then rejoin at half hull. Reset disabled pilots at wave boundaries. If neither pilot is flying at tick end, the team loses, even on a simultaneous boss kill.
- Show both hull bars, ally direction, revival timer, shared wave progress and boss bar. Results credit each pilot's kills, damage and revives without awarding solo campaign clears.

### 1v1 · Duel

- Mirrored starts, no AI or random pickups. One life each, first to three rounds. Reset hull, charge, temporary effects, projectiles and cooldowns between rounds; swap spawn sides. Keep ships locked for the match.
- A round lasts 60 seconds. If both survive, higher remaining hull percentage wins, not raw hull. On a tie, shrink the safe area toward center over 15 seconds, dealing equal percentage damage outside it. If still tied or both pilots die on the same tick, replay the round without a point. Three consecutive drawn rounds end the match in a draw.
- Show round pips, opponent hull, countdown and clearly marked arena boundary. No mid-round respawn.

### 2v2 · Wingmen and 3v3 · Squadrons

- Team elimination races with respawns, using the score and time limits above. One point per opposing pilot destroyed. Assists appear on the scoreboard, not as extra team points. A pilot who damaged the victim in the prior five seconds qualifies for an assist unless they earned the kill.
- Respawn after three seconds at the team spawn farthest from living enemies. Grant 1.25 seconds of protection, canceled on firing or using an ability. Clear owned active effects on death; restore full hull, retain earned ultimate charge and keep cooldowns running through respawn.
- Resolve all kills for a tick before declaring a winner. At the score cap or timeout, higher score wins. On a tie, play up to 30 seconds of overtime; the first tick ending with a lead wins. Simultaneous trades keep overtime going. Still tied at expiry means a draw.
- 2v2 emphasizes tracking one wingmate: show their hull and respawn timer beside the local HUD. In 3v3, show both allies, compact team scores and a short kill feed. Use team outlines **and** distinct ally/enemy markers independent of paint. Reduce allied particles before reducing hostile warning visibility.

## 3. Ships and fair play

Loan all six stock hulls to every online pilot. Allow duplicate choices. No purchased refits, specializations, augments, testing overrides or local save bonuses. Reuse the [ship balance plan](SHIP_BALANCE_PLAN.md) as the PvE reference, but pin online tuning to a version at match creation. Never silently change an active match when a patch deploys.

**Don't apply solo damage rules directly to PvP.** Base ships have 4–7 hull, while a single Pulse hit deals 1 and the solo dash can destroy small enemies instantly. Start PvP at 10× base hull, retain the primary patterns, remove ordinary post-hit invulnerability and make dash evasive rather than damaging. Test for roughly 4–8 seconds of uninterrupted primary fire to defeat a fresh opponent. Keep dash protection explicit. No passive contact damage, allied hits, friendly crowd control or global hitstop.

| Ship | PvP adaptation to test |
| --- | --- |
| Vanguard | Preserve rapid tracking. Starbreaker clears hostile shots and its shard sequence must respect PvP caps and one-hit-per-target rules; warn opponents before Nova resolves. |
| Kestrel | Flashwire decoy can distract drones, never redirect a human's aim. Cap wire/snap damage and mark Skywrite lanes for both teams. |
| Bastion | Siege Ram shield and wall block opposing shots from the front; allies can shoot through them. Plating blocks one hit, not a whole volley. |
| Specter | Deathmark phase-out suppresses automatic targeting and dims the hull; keep a visible outline. Tune mark/cut damage per target and show Zero Line's aim before damage starts. |
| Hive | Arc Foundry pylons belong to their owner; drones target opposing pilots only, respect protection and lose their lock on death. A pilot can be struck by a pulse once, never multiplied by pylons. Reset ownership on respawn. |
| Eclipse | Splash excludes its direct victim. Binary Crush drag applies once per target and must not stack with other pulls; a dash must escape a closing front. |

PvP uses no shard drops. Start charge at zero, gain 1 point per active second alive plus 0.5 per point of actual non-ultimate damage dealt, up to 100. No charge from blocked hits, overkill, allies or ultimate effects. Reset charge on cast. Tune PvP coefficients separately if a ship dominates; do not weaken its solo version to fix a duel.

## 4. Technical structure

**Use an authoritative TypeScript game server over secure WebSockets.** Players send controls, not positions, hits, cooldowns or scores. The room creator manages invites, never the simulation. A creator leaving cannot terminate a live match. Start with one long-running Node.js service and in-memory rooms; no database is needed for transient private matches.

```text
Browser A … F                          Online service
Input → local prediction ── controls ─→ session → lobby / queue → match room
Pixi + HUD + audio       ← snapshots ─                          ↓
                         ← events ────                 shared simulation
Solo Run → local settlement                    server result → online history
```

### Proposed repository boundaries

Paths are relative to the repository root. Create modules as their features land, not as empty scaffolding.

| Location | Responsibility |
| --- | --- |
| `src/app/App.ts`, `src/app/screens/` | Online entry, room, party, queue and results. Keep solo navigation and `FlightView` working without a connection. |
| `src/input.ts`, `src/online/` | Map existing controls to world-space intent, manage socket and reconnect, predict local movement, interpolate remote state, render online HUD and cues. |
| `src/sim/` | Platform-independent pilot movement, ship actions, collisions, team filters, wave rules and scoring. No Pixi, DOM, audio, storage or wall-clock reads. |
| `src/content/`, `src/rng.ts` | Shared ship and enemy definitions, versioned online modifiers and separate seeded gameplay random streams. |
| `src/net/` | Shared protocol version, message schemas, identifiers and validation limits. No secrets or server-only dependencies. |
| `server/` | Node entry point, session checks, lobby and matchmaking, authoritative room tick, reconnect seats, final results and metrics. Serve separately from the static Vite build. |

### Extract from the existing game incrementally

`src/run/types.ts` currently describes a single `LaunchSnapshot.shipId` and `stats`. `src/run/engine.ts` combines a single pilot's state, simulation, Pixi objects and sound. Running one copy per browser would produce competing versions of the same hit. Do not relay the existing solo run or replace the whole engine in one rewrite.

1. Extract pure movement and action timing first. Compare a recorded solo input sequence before and after extraction. Keep `Run` as the solo adapter and preserve Classic's separate timing and viewport behavior.
2. Introduce a separate immutable `MatchConfig` with match ID, mode, rules version, seed, fixed arena, team roster, resolved stock loadouts and limits. Keep participant state keyed by stable pilot ID, never a socket or array position.
3. Move shared projectile and ability rules into the simulation. Give every shot, drone, field and delayed effect an owner, team, entity generation and cast ID. Keep marks, Resonance counters and timers per owner and target. Filter by team before damage or control; process each death once. Queue presentation events instead of calling Pixi or audio inside the simulation.
4. Process each server tick in a stable order: consume controls → move and cast → advance AI and entities → resolve hits and pickups → commit deaths, revives and scores → decide outcome → publish state. Use seeded randomness for gameplay, including spread and drone timing; keep cosmetic randomness local.
5. Keep `src/run/settlement.ts` and browser profile saves out of online outcomes. Online results come from the server. Returning to solo must dispose sockets, remote entities and queued inputs without changing selected ships, credits, medals or records.

## 5. Network and room contracts

| Contract | Minimum data and rules |
| --- | --- |
| Session | Server-issued pilot identity, protocol version and connection ID. One controlling connection per seat. |
| Lobby | Room ID, revision, mode, region, captain, seats, team IDs, ship picks and ready flags. Validate actions against the latest revision. |
| Client input | Match ID, increasing sequence, movement vector, world-space aim point, held fire and unique dash/Q/E press IDs. Send at 30 Hz and promptly on action edges. Never trust client time for cooldowns. |
| Snapshot | Match ID, server tick, last applied input sequence per recipient, phase, clock, pilots, active entities, objectives and score. Start at 20 Hz with compact full snapshots; measure before introducing deltas. |
| Events | Unique event ID, tick, owner, target and type for casts, warnings, kills, revives and round changes. Deduplicate on receipt. Persistent effects must also exist in snapshots. |
| Result | Match ID, rules version, outcome, reason, final score, elapsed ticks and per-pilot contributions. Freeze once; repeated delivery must not produce new results. |

- **Timing:** run rooms at 60 fixed ticks/s independent of browser frame rate. Predict the local ship immediately. On a snapshot, restore authoritative state and replay only unacknowledged controls. Smooth small corrections, snap on respawn. Buffer remote movement by about 100 ms. Render predicted muzzle feedback locally; confirm damage, pickups and wins only from the server.
- **Validation:** normalize movement, clamp aim to arena bounds, reject invalid numbers, stale sequences, wrong match IDs and unavailable actions. Bound frame size, command rate and outbound queues. Coalesce unsent stale snapshots for slow clients; never let one socket block the room. Stop held actions after 250 ms without fresh input.
- **Lifecycle:** lobby → ready check → loading → countdown → active → round break or overtime when applicable → final → rematch lobby or disposal. Reject inputs outside live play. Escape opens a local menu, not a global pause. Blur clears held controls; a returning tab requests current state instead of replaying missed time.
- **Reconnect:** reserve the seat for 20 seconds after network loss. The pilot remains vulnerable and idle. Resume only with verified ownership and a short-lived reconnect credential. Replace the old connection, send a full snapshot and discard stale presses. Do not reset health, charge or cooldowns. If a match ends first, return its result instead.
- **Leaving:** in a lobby, transfer captain to the longest-present remaining member. In PvP, explicit departure or expired grace forfeits the departing team; if both teams are entirely disconnected, allow grace then close as no contest. In co-op, the remaining pilot may finish alone at the same difficulty. Never insert a replacement into active play. A server crash is a no contest, not a player loss.

## 6. Account boundary and deployment

**No sign-in screens, provider choice or password storage in this plan.** For local testing, issue temporary server-side guest identities restricted to development. For public launch, the future account service supplies a verified session with a stable `playerId` and display name. Bind it to the connection at admission. Never trust a client-selected account ID, local profile or invite code as proof of ownership. Keep credentials out of invite URLs and logs.

- Use HTTPS/WSS, validate allowed origins and rate-limit joins and code attempts. Expire unused room codes, release abandoned rooms and remove disconnected queue entries. Display names are plain text.
- First deployment: static game assets plus a regional, always-running match service with a health endpoint. Route each match to one process for its lifetime. On deploy, stop accepting new matches on the old version and let active rooms finish.
- Keep results in memory for the prototype. When accounts arrive, persist one match record keyed by match ID and one participant record per match/player. Write results idempotently. Do not award solo credits or rewrite offline saves. Add ranked ratings, cloud progression or cross-region routing only as separate decisions.
- Track server tick duration, missed ticks, room count, bytes per client, queue time, latency, reconnect success and disconnect outcomes. Measure six-player projectile-heavy fights before choosing hosting capacity.

## 7. Build order and release checks

| Milestone | Playable proof before continuing |
| --- | --- |
| 1 · Shared simulation | A headless room advances two independent pilots without WebGL. Identical seeded inputs reproduce hits and scores. Solo movement, cooldowns and Classic remain unchanged. |
| 2 · Private 1v1 | Two browsers create/join by code, ready up, finish a duel and rematch. Both agree on hits, round winners, timeout, simultaneous deaths and the final score. |
| 3 · Two-player co-op | Two friends clear four waves and the Warden. Test revival interrupted by movement, simultaneous pickup, a wipe on the boss-kill tick and a disconnected partner. |
| 4 · Team rooms | Four and six distinct clients complete 2v2 and 3v3. Test full rooms, uneven teams, duplicate ships, friendly splash, spawn protection, assists, simultaneous score-cap trades and overtime. |
| 5 · Parties and Quick Play | A pair stays together in 2v2 and 3v3. Test cancellation, declined ready checks, duplicate joins, version mismatch, captain departure, reconnect before/after grace and rematch isolation. |
| 6 · Public launch gate | Connect verified sessions. Test expired sessions, seat takeover rejection and duplicate result delivery. Run a full six-client stress match plus solo regression checks before opening public queues. |

For browser playtests start Firefox with `__NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia firefox`. Use independent browser profiles or devices for separate identities. Test at 30, 100 and 180 ms round-trip latency with jitter, short connection stalls and a tab switch. All clients must converge on the same outcome, with no duplicated casts or rewards. Target a 95th-percentile server simulation step below 16.7 ms at the intended room load. Verify offline Home and solo play with the online service unavailable.
