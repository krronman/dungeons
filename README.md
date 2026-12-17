# Nightward

A real-time, top-down murder mystery for desktop browsers. The original Korean expedition game remains available at `/expedition/`.

## Run and test locally

Install Node.js 22 or later and npm. From this directory run

```sh
npm ci
npm test
npm start
```

Open http://localhost:3000 in three browser windows, enter different aliases and join. Separate browser profiles keep guest saves distinct. The countdown starts at two players (Sheriff and Murderer). Additional players are Innocents. Names are normalized and reserved case-insensitively across active connections. Check that each window shows a different role. A fourth window joining during play enters another lobby. To test two simultaneous rounds, set `ROOM_SIZE=3` and open six clients. Check http://localhost:3000/health for a JSON response.

Move with WASD or arrows, aim with the mouse and left-click to attack. Walk onto coins or a dropped pistol to collect them. Use **Bag** for your inventory and the gear for name labels and particles. Spectators can cycle between survivors.

- **Murderer** — left-click to swing within 66 world units in a forward arc. Right-click to throw a spinning knife up to 480 units. Swing cooldown is 0.9 seconds. Throwing locks aim and prevents swinging for 0.5 seconds before release, then starts an independent 1-second throw cooldown. Win by eliminating everyone else or surviving until time expires.
- **Sheriff** — unlimited ammunition with a 2-second reload. Shooting an Innocent eliminates both players. Eliminated gun carriers drop the pistol with its remaining reload time.
- **Innocent** — survive and help stop the Murderer. Pick up the pistol to shoot. The town wins when the Murderer is eliminated or disconnects.

A disconnect during play counts as elimination. Reconnecting enters matchmaking again. The seven-second results screen leads to another lobby countdown if enough players remain.

## Manual Render Web Service setup

1. Connect this repository and select the branch containing Nightward. Use the repository root and the Node runtime.
2. Set the build command to `npm ci` and the start command to `npm start` (runs `node server.js`). No frontend compilation is required.
3. Use one instance and set the health check path to `/health`. Keep the platform-provided port. HTTP and WebSocket upgrades share the listener on `0.0.0.0`. The browser uses WSS on HTTPS pages.
4. Optionally set the environment variables below, then deploy manually. Verify the public health endpoint and repeat the three-window test.

| Variable | Default | Meaning |
| --- | --- | --- |
| PORT | 3000 | HTTP and WebSocket port |
| ROOM_SIZE | 8 | Maximum 2–12 players in each room |
| TICK_RATE | 30 | 15–60 server updates per second |
| ROUND_SECONDS | 120 | 10–600 seconds |
| COUNTDOWN_SECONDS | 10 | 2–60 seconds |
| REDIS_URL | unset | Optional private Redis connection URL for guest coin balances |

No environment variables are required locally. Keep Redis credentials in the service environment. With Redis enabled the server waits for Redis at startup. In-memory profiles expire after an hour offline or on restart. The browser stores a server-issued guest token. Clearing storage loses access to the save. Concurrent tabs using one token receive separate guest profiles. There is no account recovery. Redis write failures are logged and coins earned during outages may be lost.

Rooms are process-local and restart with the service. Redis stores balances only. Multiple instances would require shared matchmaking, routing each room to its authoritative process and coordinating room lifecycle and state across processes.

## Project layout

- `server.js` serves Express routes, WebSocket connections, heartbeat, shutdown and the original expedition server.
- `server/network.js` manages Nightward's `/play` sockets, room matching, input validation, guest profiles and per-client deltas with full updates every four seconds.
- `server/game.js` controls movement, roles, attacks, rewards and round transitions. `server/maps.js` defines Civic Plaza, Ashwick Archives, Glasshouse and collision geometry.
- `mystery/plaza.js` draws the lobby. Matchmaking stays automatic throughout the plaza. The shop, trading and practice districts are landmarks. Use Bag to inspect inventory.
- `mystery/weapons.js` builds transparent weapon sprites and caches PixelFX animations from `public/vendor`. Your weapon is visible to you while idle. Other players see it during validated actions.
- `mystery/` contains the HTML, CSS, browser client and Canvas pixel artwork.
- `test/mystery*.test.js` checks game rules, spawn connectivity, private state and simultaneous rooms. `npm test` includes the original expedition tests.
- `public/` and the other root gameplay modules support Expedition.

---

# 달그늘 원정대 · Dungeons

A Korean desktop browser roguelite for solo or 2–4 players. Requires Node.js 22+ and npm.

```sh
npm ci
npm test
npm start
```

Open http://localhost:3000/expedition/. The single Node web service binds 0.0.0.0 and uses PORT when supplied. No bundling, database, static site or separate socket service is needed. For a Render web service the build command is `npm ci` and start command is `npm start`. Use a single instance with WebSocket support. Rooms live in memory and end on restart. This repository does not manage hosting settings.

## Play

Choose 혼자 하기 for solo or 함께 하기 to create or join a room with its six-digit code. The first player starts the run, and host status transfers on disconnect. Use separate browser profiles for separate saves.

- Move with WASD or arrows. Hold Shift while moving for 20% more speed. Sprinting consumes 20 stamina per second, resting restores 15 per second. After exhaustion recover to 20 before sprinting again. Aim with the mouse and click or hold left to attack. Use 1–2 for weapons and 3–4 for utilities.
- Starting selection hides unknown names and shows black silhouettes. Only Common weapon discoveries unlock starting choices. Utilities never enter the weapon discovery list, starter list or forge.
- Each item-room reward and shop offer independently rolls 50% weapon or 50% utility. The utility pool is uniform. Health potions restore up to 150 HP (200 maximum) and cannot be wasted at full health. Chairs pierce for 300 damage, shuriken hit one enemy for 100. Both travel up to three player widths (16 pixels each, excluding scarf and equipment). Left-click once per use. Potions and shuriken stack to eight, chairs occupy a slot each. Click matching stacks to merge into the second slot.
- E opens the inventory. Drag or click two slots to swap. Five backpack slots accept both types. Four equipment slots remain reserved. An unclaimed offer remains if storage is full. Escape closes panels. Multiplayer continues during inventory management.
- Enter red rooms to fight. The party regroups and all exits seal until the last enemy falls. Fallen allies return on clear. Approach the center of a gold room and press F to interact. Shops display prices, the fountain gives a free find, the forge upgrades based on current grade for 20, 40, 80, 160 or 320 gold (Mythic is capped) and the altar increases damage for the run.
- Each floor adds a separate exit to the original 2–5 rooms. After clearing every fight, follow the mint marker to the unlocked exit room and press F at the stairs. Each tenth floor ends with a boss. The host can continue after victory or return to the lobby.
- Gold and highest discovered grades are stored in this browser's localStorage under moon.v1. The starting selector requires a recorded Common acquisition. Old saves import Common entries and the starter sword. Higher-grade-only legacy records cannot prove a prior Common find. Drop weights in thousandths are 425/350/160/50/10/5. Starting gear always has common quality. Local progress is user-editable and unsuitable for competitive rankings. Only the initial connection imports it. No accounts or cross-device sync.

## Development

- server.js serves public files and validates WebSocket commands. A 30 Hz simulation sends moving entities and transient events, caching unchanged layouts and private inventory data per connection.
- game.js coordinates floors and sessions. combat.js defines enemies and attack behaviors. inventory.js owns transactions and reset rules.
- public/data.js centralizes stamina, forge prices, linear enemy health and damage scaling and contains weapon, rarity, class and region registries. public/map.js generates connected lattice rooms and provides collision tests. The first three region themes cycle with increasing difficulty.
- public/client.js handles Korean menus, local saves and controls. motion.js interpolates timestamped server positions with stable entity IDs and immediate encounter warps. art.js and render.js draw sprites and tiled environments. effects.js uses the vendored [PixelFX](https://github.com/patch-gg/pixelfx) runtime and modules plus a local bow effect and projectile trails. See [license](public/vendor/LICENSE) and [notices](public/vendor/NOTICE.md).
- Run npm test after changing balancing or collision rules. To check multiplayer, open two profiles, join the same room, compare the minimaps and trigger combat. Check the host can leave and the other player can continue.
