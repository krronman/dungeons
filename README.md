# Nightward

A real-time, top-down murder mystery for desktop browsers. The original Korean expedition game remains available at `/expedition/`.

## Run and test locally

Install Node.js 22 or later and npm. From this directory run

```sh
npm ci
npm test
npm start
```

Open http://localhost:3000 in three windows and select **Play as Guest** in each. The countdown starts at two players (Sheriff and Murderer). Additional players are Innocents. A fourth window joining during play enters another lobby. To test two simultaneous rounds, set `ROOM_SIZE=3` and open six clients. Check http://localhost:3000/health for a JSON response.

## Accounts and outfits

- **Play as Guest** works without a database. Every guest connection gets a temporary name. Disconnecting discards gold, clothing and purchases. Guest data never goes to Redis.
- **Register** with a unique username of 1–14 letters, numbers, spaces, underscores or hyphens. Names are normalized and compared without case. The Guest- prefix is reserved. Passwords require at least 10 characters and at most 72 UTF-8 bytes. Registration signs you in.
- **Login** restores your gold, clothing, purchases and equipped items. Use **Continue playing** after a reload or **Settings → Log out** to end your session. Only one connection can play on an account at once. A secure, HTTP-only cookie refers to a server session lasting up to 12 hours. Sessions expire on server restart. Use HTTPS in production. Plain HTTP sign-in is limited to localhost and loopback.
- **Character** shows the player preview and independent shirt and pants pickers. Previously purchased gold name stars are retained.

## Skills and equipment

Open **Shop** between rounds to buy a skill once. Equip it in **Inventory** under its role. The other four tabs include free knife and gun finishes, a knife trail and an elimination effect. Your selections stay locked during play.

| Skill | Price | Role | Use |
| --- | ---: | --- | --- |
| Ghost | 1,200 | Murderer | Press F or click the skill button. Vanish for 3 seconds and move 5% faster. The 40-second cooldown starts immediately. You can still attack and be hit. |
| Magnet | 800 | Innocent | Automatically collect visible coins within 2 dis. Walls block attraction. |

Each round lasts 180 seconds unless a team wins early. Up to 50 gold per player can be collected per round. There is no 50-gold limit on the account balance. Ashwick Archives and Glasshouse each have 96 coins distributed across 12 districts.

Move with WASD or arrows, aim with the mouse and left-click to attack. Scroll up to zoom in or down to zoom out (0.7× to 1.85×). One dis equals the default player width of 21 world pixels at every zoom level. Walk onto coins or a dropped pistol to collect them. Use the gear for name labels and particles. Spectators can cycle between visible survivors.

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
| COUNTDOWN_SECONDS | 10 | 2–60 seconds |
| UPSTASH_REDIS_REST_URL | unset | Existing Upstash Redis HTTPS REST endpoint |
| UPSTASH_REDIS_REST_TOKEN | unset | Server-only read/write REST token for that database |
| REDIS_URL | unset | Optional Redis protocol fallback when both REST variables are absent |

Set both REST variables on the server for registered accounts. Never commit credentials or put them in the browser. Each account uses a `nightward:user:` hash. Registration reserves its identity atomically with HSETNX. The identity includes a UUID, display name, bcrypt hash and creation time. Missing progress fields mean zero gold and the default outfit. The old anonymous guest keys are ignored.

Changes are batched for 600 ms and flushed on disconnect. Version checks and operation IDs protect retries against duplicate rewards. If a save is delayed the game displays a warning. A crash before a flush or a prolonged database outage can lose unsaved changes. After disconnect the server stops retrying after ten consecutive failures. The database must permit HMGET, HSETNX and EVAL. The account tests simulate the REST endpoint locally without real credentials. To verify a configured database, register a fresh test user, collect gold, change both colors, log out and log back in from a separate browser profile.

Rooms and active sessions are process-local. Multiple instances would require shared matchmaking, session coordination and routing each room to its authoritative process.

## Project layout

- `server.js` serves Express routes, WebSocket connections, heartbeat, shutdown and the original expedition server.
- `server/accounts.js` manages authentication, Redis access and save retries. `server/network.js` handles room matching and private and public WebSocket updates. Movement deltas omit names and colors. Appearance changes are sent once, separately from movement.
- `mystery/character.js` draws the reference-based player and derives eight-direction animation from interpolated distance. Animation frames never cross the network. The renderer caches only the current map background and reuses coin artwork.
- `server/game.js` controls movement, roles, attacks, rewards and round transitions. `server/maps.js` defines Civic Plaza, Ashwick Archives, Glasshouse and collision geometry.
- `mystery/plaza.js` draws the lobby. Matchmaking stays automatic throughout the plaza.
- `mystery/catalog.js` defines prices, starting equipment and shared units. `mystery/inventory.js` draws both panels. `server/inventory.js` validates purchases and equipment. Old accounts without inventory data receive the starter items. Redis writes update inventory and gold in one versioned operation.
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
