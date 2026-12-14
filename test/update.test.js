import test from "node:test";
import assert from "node:assert/strict";
import { scaled, stamina, upgradeCost } from "../public/data.js";
import { inventory, reset } from "../inventory.js";
import { floor, step, command } from "../game.js";
function fixture() {
  const p = { gold: 3100, book: { 0: 0 }, start: 0 };
  reset(p);
  const g = { ps: [p] };
  floor(g, 1);
  return { p, g };
}
test("sprint speed, exhaustion, rest and recovery", () => {
  let { p, g } = fixture(),
    input = { x: 1, sprint: false },
    map = new Map([[p, input]]);
  step(g, map);
  let normal = p.x;
  p.x = 0;
  input.sprint = true;
  step(g, map);
  assert.equal(p.x, normal * 1.2);
  for (let i = 1; i < 150; i++) {
    p.x = 0;
    step(g, map);
  }
  assert.equal(p.energy, 0);
  p.x = 0;
  step(g, map);
  assert.equal(p.x, normal);
  input.x = 0;
  for (let i = 0; i < 220; i++) step(g, map);
  assert.equal(p.energy, stamina.max);
  assert(!p.tired);
});
test("independent forge histories, funds, caps and common discovery", () => {
  const { p } = fixture(),
    forge = { type: "forge", offers: [] },
    take = { op: "take", i: 0 };
  inventory(p, take, { offers: [{ id: 5, t: 2, cost: 0 }] });
  assert(!p.common.includes(5));
  inventory(p, take, { offers: [{ id: 5, t: 0, cost: 0 }] });
  assert(p.common.includes(5));
  assert.equal(p.book[5], 2);
  for (const cost of [100, 200, 400, 800, 1600]) {
    assert.equal(upgradeCost(p.slots[0]), cost);
    inventory(p, take, forge);
    assert.equal(upgradeCost(p.slots[1]), 100);
  }
  assert.equal(p.gold, 0);
  p.gold = 5000;
  inventory(p, take, forge);
  assert.equal(p.gold, 5000);
  assert.equal(p.slots[0].t, 5);
  p.slot = 1;
  p.gold = 99;
  inventory(p, take, forge);
  assert.equal(p.gold, 99);
  assert.equal(p.slots[1].t, 2);
  p.gold = 100;
  inventory(p, take, forge);
  assert.equal(p.gold, 0);
  assert.equal(p.slots[1].t, 3);
});
test("floor scaling and repeated runs with locked exits", () => {
  let { g, p } = fixture();
  const base = { hp: 30, dmg: 10 };
  for (let f = 1; f <= 100; f++) {
    const a = scaled(base, f),
      b = scaled(base, f + 1);
    assert(b.hp > a.hp && b.dmg >= a.dmg);
    floor(g, f);
    const exit = g.rooms.at(-1);
    p.x = exit.x;
    p.y = exit.y;
    command(g, p, { op: "next", floor: f + 10 });
    assert.equal(g.phase, "play");
    assert.equal(g.floor, f);
    p.hp = 0;
    step(g, new Map());
    command(g, p, { op: "back" });
    assert.equal(g.rooms.length, 0);
    assert.equal(g.bullets.length, 0);
    command(g, p, { op: "start" });
    assert.equal(g.floor, 1);
  }
});
