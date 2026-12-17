import { test } from "node:test";
import assert from "node:assert/strict";
import { Room } from "../server/game.js";
import { maps, lobby, free } from "../server/maps.js";
function fixture(count = 3) {
  const r = new Room(12, 60, 2);
  for (let i = 0; i < count; i++) r.join({ balance: 0 });
  r.tick(0, 0);
  r.tick(2000, 0);
  const [m, s, ...others] = ["Murderer", "Sheriff", "Innocent"].flatMap(
    (role) => r.players.filter((p) => p.role === role),
  );
  r.coins = [];
  [m, s, ...others].forEach((p, i) =>
    Object.assign(p, { x: 584 + i * 48, y: 448, angle: 0 }),
  );
  return { r, m, s, i: others[0], j: others[1] };
}
test("each spawn has clear space and a route to every other spawn", () => {
  for (const map of [lobby, ...maps]) {
    const queue = [map.points[0]],
      seen = new Set();
    for (const { x, y } of queue) {
      const k = x + "," + y;
      if (seen.has(k) || !free(map, x, y)) continue;
      seen.add(k);
      for (const d of [-8, 8]) queue.push({ x: x + d, y }, { x, y: y + d });
    }
    for (const { x, y } of map.points)
      assert.ok(seen.has(x + "," + y), map.name + " " + x + "," + y);
  }
});
test("minimum population, cancellation, random distinct roles and rotation", () => {
  const r = new Room();
  r.join({});
  r.tick(0, 0);
  assert.equal(r.phase, "Lobby");
  const p = {};
  r.join(p);
  r.tick(1, 0);
  assert.equal(r.phase, "Countdown");
  r.leave(p, 2);
  assert.equal(r.phase, "Lobby");
  r.join(p);
  r.join({});
  r.tick(3, 0);
  r.tick(10003, 0);
  const before = r.players.map((p) => p.role);
  assert.equal(new Set(before).size, 3);
  r.tick(r.end, 0);
  assert.equal(r.result.winner, "Murderer");
  r.tick(r.end, 0);
  r.tick(r.end, 0);
  r.players.forEach((p, i) => assert.notEqual(p.role, before[i]));
});
test("plaza districts have accessible approaches and solid furniture", () => {
  assert.equal(lobby.name, "Civic Plaza");
  assert.equal(lobby.points.length, 12);
  for (const [x, y, w, h] of lobby.walls)
    assert.ok(!free(lobby, x + w / 2, y + h / 2));
  for (const [x, y] of [
    [19, 7],
    [29, 15],
    [9, 15],
    [19, 26],
  ])
    assert.ok(free(lobby, x * 32, y * 32));
});
test("throw is restricted, swept, locks melee during preparation and stops after one hit", () => {
  const { r, m, s, i } = fixture();
  Object.assign(s, { x: 650 });
  Object.assign(i, { x: 680 });
  r.attack(s, 2100, true);
  assert.equal(r.flight, null);
  assert.equal(s.ready, 0);
  r.attack(m, 2100, true);
  r.attack(m, 2101);
  assert.deepEqual(
    r.events.map((e) => e.kind),
    ["prepare"],
  );
  r.attack(m, 2599);
  assert.equal(m.ready, 0);
  assert.equal(r.flight, null);
  m.angle = Math.PI;
  r.tick(2600, 0);
  assert.equal(r.flight.event.a, 0);
  assert.ok(s.alive);
  r.tick(2700, 0.07);
  assert.ok(!s.alive && i.alive && r.gun && !r.flight);
  assert.deepEqual(
    r.events.map((e) => e.kind),
    ["prepare", "throw", "land", "out"],
  );
  r.attack(m, 3599, true);
  assert.equal(m.prepare, null);
  r.attack(m, 3600, true);
  assert.equal(m.prepare.at, 4100);
  assert.equal(r.flight, null);
});
test("throw stops at the wall and never carries into results", () => {
  const { r, m, s } = fixture();
  r.map = maps[0];
  Object.assign(m, { x: 160, y: 64 });
  Object.assign(s, { x: 390, y: 64 });
  r.attack(m, 2100, true);
  r.tick(2600, 0);
  assert.equal(r.flight.event.len, 160);
  r.tick(2900, 0.01);
  assert.ok(s.alive && !r.flight);
  r.attack(m, 3600, true);
  r.tick(4100, 0);
  r.leave(m, 4101);
  assert.ok(!r.flight && r.result.winner === "Town");
});
test("movement, blade and bullet stop at walls", () => {
  const { m, s, r } = fixture();
  r.map = maps[0];
  Object.assign(m, { x: 306, y: 64, dx: 1 });
  Object.assign(s, { x: 366, y: 64, angle: Math.PI });
  r.tick(2050, 0.05);
  assert.equal(m.x, 306);
  r.attack(s, 2100);
  r.attack(s, 2200);
  assert.equal(s.ready, 4100);
  r.attack(m, 2200);
  assert.ok(s.alive && m.alive);
});
test("single pickup and reward, spectator lock, inherited gun and one result", () => {
  const { m, s, r, i, j } = fixture(4);
  r.attack(m, 2100);
  assert.ok(!s.alive && r.gun);
  s.dx = 1;
  i.x = j.x = s.x;
  r.coins = [{ x: s.x, y: s.y }];
  r.tick(2150, 0.05);
  assert.equal(s.x, 632);
  assert.equal(i.balance + j.balance, 1);
  assert.equal(i.armed, true);
  assert.equal(j.armed, false);
  assert.equal(r.gun, null);
  r.attack(m, 2151);
  assert.ok(i.alive);
  i.angle = Math.PI;
  r.attack(i, 2300);
  assert.equal(r.result.winner, "Town");
  const result = r.result;
  r.leave(i, 2400);
  r.check(90000);
  assert.equal(r.result, result);
});
test("disconnect drops weapon, final elimination wins, friendly fire costs both lives", () => {
  const { r, m, s, i } = fixture();
  r.leave(s, 2100);
  assert.ok(r.gun);
  i.x = 630;
  r.attack(m, 2200);
  assert.equal(r.result.winner, "Murderer");
  const f = fixture();
  f.r.attack(f.s, 2100);
  assert.ok(!f.s.alive && !f.i.alive && f.r.gun.ready === 4100);
  assert.equal(f.r.result.winner, "Murderer");
});
test("unlimited ammo, directional blade range and disconnect victory", () => {
  const { r, m, s, i } = fixture();
  m.angle = Math.PI;
  r.attack(m, 2100);
  assert.ok(s.alive);
  m.x = 500;
  m.angle = 0;
  r.attack(m, 3200);
  assert.ok(s.alive);
  s.angle = -Math.PI / 2;
  for (let t = 4000; t < 24000; t += 2000) {
    r.attack(s, t);
    assert.equal(s.ready, t + 2000);
    r.attack(s, t + 1999);
    assert.equal(s.ready, t + 2000);
  }
  assert.equal(r.events.filter((e) => e.kind === "shot").length, 10);
  r.leave(m, 25000);
  assert.equal(r.result.winner, "Town");
});
test("duel starts with two and ends on disconnect", () => {
  const { r, m, s } = fixture(2);
  assert.ok(m && s);
  assert.equal(r.players.length, 2);
  r.leave(s, 2200);
  assert.equal(r.result.winner, "Murderer");
});
