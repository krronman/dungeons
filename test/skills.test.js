import { test } from "node:test";
import assert from "node:assert/strict";
import { Room } from "../server/game.js";
import { change } from "../server/inventory.js";
import { starter, DIS } from "../mystery/catalog.js";
import { broadcast } from "../server/network.js";
import { maps, free } from "../server/maps.js";

function setup() {
  const room = new Room();
  for (const id of ["a", "b", "c", "d"]) {
    const packets = [];
    room.join({
      id,
      name: id,
      balance: 2000,
      look: "00b7efb4b4b4",
      packets,
      ws: {
        readyState: 1,
        frame: 0,
        send: (data) => packets.push(JSON.parse(data)),
      },
    });
  }
  room.start(1000);
  room.coins = [];
  const [m, s, i, j] = ["Murderer", "Sheriff", "Innocent"].flatMap((role) =>
    room.players.filter((p) => p.role === role),
  );
  [m, s, i, j].forEach((p, n) =>
    Object.assign(p, { x: 570 + 48 * n, y: 448, angle: 0 }),
  );
  return { room, m, s, i, j };
}
function own(p, id) {
  change(p, "buy", id);
  change(p, "equip", id);
}

test("server purchase prices, replay resistance, slot ownership and guest reset", () => {
  const p = { balance: 1199, bag: starter() };
  change(p, "buy", "ghost");
  change(p, "equip", "ghost");
  assert.equal(p.balance, 1199);
  assert.equal(p.bag.equipped.murderer, undefined);
  p.balance = 3000;
  own(p, "ghost");
  change(p, "buy", "ghost");
  change(p, "buy", "star");
  change(p, "buy", "__proto__");
  assert.equal(p.balance, 1800);
  own(p, "magnet");
  assert.equal(p.balance, 1000);
  assert.equal(p.bag.equipped.innocent, "magnet");
  change(p, "unequip", "ghost");
  assert.equal(p.bag.equipped.murderer, undefined);
  assert.equal(p.bag.equipped.innocent, "magnet");
  assert.ok(!starter().owned.includes("magnet"));
});
test("ghost conceals coordinates, weapons and movement even during resync and permits hits", () => {
  const { room: r, m, s, i } = setup();
  assert.ok(!r.ghost(m, 1000));
  own(m, "ghost");
  own(i, "ghost");
  assert.ok(!r.ghost(i, 1000));
  broadcast(r, 1000);
  assert.ok(r.ghost(m, 1100));
  assert.ok(!r.ghost(m, 1101));
  m.dx = 1;
  r.tick(1150, 0.05);
  assert.ok(Math.abs(m.x - 570 - 175 * 0.05 * 1.05) < 1e-6);
  r.attack(m, 1150);
  assert.ok(!s.alive);
  broadcast(r, 1150);
  const peer = i.packets.at(-1);
  assert.deepEqual(
    peer.actors.find((a) => a.id === m.id),
    { id: m.id, hidden: true },
  );
  assert.ok(
    !peer.ghost && !peer.bag && !peer.events.some((e) => e.kind === "slash"),
  );
  assert.equal(m.packets.at(-1).ghost.until, 4100);
  assert.ok(!m.packets.at(-1).events.some((e) => e.kind === "slash"));
  i.syncAt = 0;
  broadcast(r, 4099);
  assert.ok(
    !i.packets.at(-1).actors.some((a) => a.id === m.id && a.x !== undefined),
  );
  broadcast(r, 4100);
  assert.equal(
    i.packets.at(-1).actors.find((a) => a.id === m.id).x,
    Math.round(m.x * 10) / 10,
  );
  assert.equal(i.packets.filter((packet) => packet.bag).length, 1);
  const x = m.x;
  r.tick(4150, 0.05);
  broadcast(r, 4150);
  assert.equal(m.x - x, 175 * 0.05);
  assert.ok(
    i.packets
      .at(-1)
      .actors.some((a) => a.id === m.id && a.x === Math.round(m.x * 10) / 10),
  );
  assert.ok(!r.ghost(m, 41099));
  assert.ok(r.ghost(m, 41100));
  i.armed = true;
  i.angle = Math.PI;
  r.attack(i, 41200);
  assert.equal(r.result.winner, "Town");
});
test("magnet is passive only for eligible innocents, exact at 42 units and blocked by walls", () => {
  const { room: r, m, i, j } = setup();
  assert.equal(DIS, 21);
  r.map = maps[0];
  own(m, "magnet");
  r.coins = [
    { x: m.x - 30, y: m.y },
    { x: i.x, y: i.y + 42 },
    { x: i.x, y: i.y - 42.01 },
  ];
  r.tick(1100, 0);
  assert.equal(r.coins.length, 3);
  own(i, "magnet");
  own(j, "magnet");
  Object.assign(j, { x: i.x, y: i.y });
  r.tick(1200, 0);
  assert.equal(i.earned + j.earned, 1);
  assert.equal(r.coins.length, 2);
  assert.ok(r.events.some((e) => e.kind === "pull"));
  Object.assign(i, { x: 306, y: 178 });
  r.coins = [{ x: 334, y: 206 }];
  r.tick(1300, 0);
  assert.equal(r.coins.length, 1);
});
test("180 seconds, 50 gold per player and reset next round", () => {
  const { room: r, i, j } = setup();
  assert.equal(r.end, 181000);
  own(i, "magnet");
  r.coins = Array.from({ length: 55 }, () => ({ x: i.x, y: i.y }));
  r.tick(1300, 0);
  r.tick(1400, 0);
  assert.equal(i.balance, 1250);
  assert.equal(i.earned, 50);
  assert.equal(r.coins.length, 5);
  j.x = i.x;
  j.dx = 1;
  r.tick(1500, 0);
  assert.equal(j.earned, 1);
  r.tick(180999, 0);
  assert.equal(r.phase, "Playing");
  r.tick(181000, 0);
  assert.equal(r.result.winner, "Murderer");
  r.tick(r.end, 0);
  r.tick(r.end, 0);
  assert.equal(i.earned, 0);
  assert.equal(i.balance, 1250);
});
test("expanded maps are connected at all traversable grid points and supply all districts", () => {
  const { room: r } = setup();
  for (let k = 0; k < 2; k++) {
    r.start(0);
    const m = r.map;
    assert.ok(m.w > 1280 && m.h > 896);
    const seen = new Set(),
      queue = [m.points[0]];
    for (const { x, y } of queue) {
      const key = x + y * m.w;
      if (seen.has(key) || !free(m, x, y)) continue;
      seen.add(key);
      for (const step of [-16, 16])
        queue.push({ x: x + step, y }, { x, y: y + step });
    }
    for (let x = 16; x < m.w; x += 16)
      for (let y = 16; y < m.h; y += 16)
        if (free(m, x, y))
          assert.ok(seen.has(x + y * m.w), m.name + " " + x + "," + y);
    for (const p of m.points)
      for (const q of m.points)
        if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 160);
    assert.equal(r.coins.length, 96);
    for (const c of r.coins) assert.ok(seen.has(c.x + c.y * m.w));
  }
});
