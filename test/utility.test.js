import test from "node:test";
import assert from "node:assert/strict";
import { reward } from "../public/map.js";
import { utilities, maxHP } from "../public/utility.js";
import { inventory, reset } from "../inventory.js";
import { floor, step, command } from "../game.js";
import { attack, combat } from "../combat.js";
function player() {
  const p = { book: { 0: 0 }, gold: 1000, start: 0 };
  reset(p);
  return p;
}
function offer(util, cost = 0) {
  return {
    type: "shop",
    offers: [{ util, count: 1, cost, t: utilities[util].t }],
  };
}
const take = { op: "take", i: 0 };
test("item and shop choose category before utility, with an exact half boundary", () => {
  for (const type of ["item", "shop"]) {
    for (let i = 0; i < 100; i++) {
      const draws = [i / 100, 0.8];
      const item = reward(type, () => draws.shift());
      assert.equal(item.util, i < 50 ? "shuriken" : undefined);
      assert.equal(draws.length, i < 50 ? 0 : 1);
    }
  }
  assert.equal(reward("gift", () => 0).util, undefined);
});
test("stack spill, partial merges, full storage and exclusive purchases", () => {
  const p = player(),
    q = player();
  for (let i = 0; i < 10; i++) inventory(p, take, offer("potion"));
  const s = p.slots;
  assert.deepEqual(
    s.slice(2, 4).map((i) => i.count),
    [8, 2],
  );
  inventory(p, { op: "swap", i: 2, j: 3 });
  assert.deepEqual(
    s.slice(2, 4).map((i) => i.count),
    [2, 8],
  );
  for (let i = 0; i < 5; i++) inventory(p, take, offer("chair"));
  assert(s.slice(4).every((i) => i.count === 1));
  const r = offer("shuriken", 16);
  inventory(p, take, r);
  assert.equal(p.gold, 1000);
  assert(r.offers[0]);
  inventory(q, take, r);
  inventory(p, take, r);
  assert.equal(q.gold, 984);
  assert.equal(r.offers[0], null);
  inventory(p, take, offer("potion", 12));
  assert.equal(s[2].count, 3);
  assert.equal(p.gold, 988);
  p.slot = 2;
  inventory(p, take, { type: "forge", offers: [] });
  assert.equal(p.gold, 988);
  assert.deepEqual(p.book, { 0: 0 });
  assert.deepEqual(p.common, [0]);
  inventory(p, { op: "discard", i: 0 });
  assert(s[0]);
});
test("held input consumes once, potion heals 150 and respects max in solo and party", () => {
  for (const count of [1, 2]) {
    const p = player(),
      g = { ps: Array.from({ length: count }, (_, i) => (i ? player() : p)) };
    floor(g, 1);
    for (let i = 0; i < 2; i++) inventory(p, take, offer("potion"));
    p.slot = 2;
    const input = { fire: true, tap: true },
      inputs = new Map([[p, input]]);
    step(g, inputs);
    assert.equal(p.slots[2].count, 2);
    p.hp = 20;
    step(g, inputs);
    assert.equal(p.hp, 20);
    input.tap = true;
    step(g, inputs);
    step(g, inputs);
    assert.equal(p.hp, 170);
    assert.equal(p.slots[2].count, 1);
    input.tap = true;
    step(g, inputs);
    assert.equal(p.hp, maxHP);
    assert.equal(p.slots[2], null);
  }
});
test("chair pierces once per enemy, shuriken hits nearest only, throws end at three tiles", () => {
  for (let util of ["chair", "shuriken"]) {
    const p = player(),
      g = { ps: [p] };
    floor(g, 1);
    inventory(p, take, offer(util));
    p.slot = 2;
    p.buff = 100;
    g.foes = [42, 18, 75].map((x) => ({ x, y: 0, hp: 500 }));
    attack(g, p, { tap: true });
    assert.equal(p.slots[2], null);
    const b = g.bullets[0];
    for (let i = 0; i < 9; i++) combat(g);
    assert.equal(g.bullets.length, 0);
    assert.equal(b.x, util === "chair" ? 48 : 18);
    assert.deepEqual(
      g.foes.map((e) => e.hp),
      util === "chair" ? [200, 200, 500] : [500, 400, 500],
    );
  }
});
test("utilities and non-common grades cannot become lobby equipment", () => {
  const p = player(),
    g = { phase: "lobby", ps: [p] };
  p.common.push(4);
  for (let t = 1; t < 6; t++) command(g, p, { op: "choose", i: 4, t });
  command(g, p, { op: "choose", i: 4, util: "potion" });
  assert.equal(p.start, 0);
});
