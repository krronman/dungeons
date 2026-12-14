# 달그늘 원정대 · Dungeons

A Korean desktop browser roguelite for solo or 2–4 players. Requires Node.js 22+ and npm.

```sh
npm ci
npm test
npm start
```

Open http://localhost:3000. The single Node web service binds 0.0.0.0 and uses PORT when supplied. No bundling, database, static site or separate socket service is needed. For a Render web service the build command is `npm ci` and start command is `npm start`. Use a single instance with WebSocket support. Rooms live in memory and end on restart. This repository does not manage hosting settings.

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
